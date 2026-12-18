/**
 * Where the full meditation route sends a request for another language than the recording's.
 *
 * No `+` prefix on the filename: Vike loads every `+`-prefixed file under `pages/` as a config
 * file. See docs/rules/testing.md.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PageContextServer } from 'vike/types'

const loadMeditation = vi.fn()
const settings = { availableLocales: ['en', 'de', 'fr'] as string[] }
const preview = { active: false, scope: null, token: null }

vi.mock('@/pages/meditations/[id]/_meditation', () => ({
  loadMeditation: (...args: unknown[]) => loadMeditation(...args),
}))
vi.mock('@/server/site-context', () => ({
  loadSiteContext: async () => ({ settings, t: () => '' }),
}))
vi.mock('@/server/live-preview', () => ({ loadLivePreview: async () => preview }))

const { data } = await import('./+data')

interface AbortError {
  _pageContextAbort?: { _urlRedirect?: { url: string; statusCode: number } }
}

/** A request for meditation 7 in `locale`; `+onBeforeRoute` has stripped the prefix already. */
function request(locale: string, search = ''): PageContextServer {
  return {
    locale,
    urlPathname: '/meditations/7',
    urlParsed: {
      origin: 'https://wemeditate.com',
      href: `https://wemeditate.com/meditations/7${search}`,
    },
  } as unknown as PageContextServer
}

/** The redirect a request throws, or `null` when it renders. */
async function redirectOf(locale: string, search = '') {
  try {
    await data(request(locale, search))
  } catch (error) {
    const target = (error as AbortError)._pageContextAbort?._urlRedirect

    if (!target) throw error

    const { pathname, search: query } = new URL(target.url)

    return { url: `${pathname}${query}`, status: target.statusCode }
  }

  return null
}

/** The loader's answer for a meditation recorded in `recorded`, read at `locale`. */
function recordedIn(recorded: string | null | undefined, locale: string) {
  loadMeditation.mockResolvedValue({
    meditation: { id: 7, title: 'Morning', locale: recorded },
    musicTracks: [],
    locale,
    id: '7',
  })
}

beforeEach(() => {
  settings.availableLocales = ['en', 'de', 'fr']
  preview.active = false
})

describe('the full meditation route', () => {
  it.each([
    [
      'another language to the English address of an English recording',
      'en',
      'de',
      '/meditations/7',
    ],
    [
      'another language to the recording’s own address when the site offers it',
      'de',
      'fr',
      '/de/meditations/7',
    ],
    ['English to the recording’s own language, too', 'de', 'en', '/de/meditations/7'],
    ['a recording in a language the site does not offer to English', 'ru', 'fr', '/meditations/7'],
    // `locale` is required upstream, but a read that drops it must not strand a reader on a
    // non-English address with no recording language to send them to.
    [
      'a recording with no language to English, as one nobody offers',
      undefined,
      'de',
      '/meditations/7',
    ],
  ])('sends %s', async (_what, recorded, locale, url) => {
    recordedIn(recorded, locale)

    expect(await redirectOf(locale)).toEqual({ url, status: 302 })
  })

  it.each([
    ['the recording’s own address', 'de', 'de'],
    ['English where the recording’s language is not offered', 'ru', 'en'],
    ['English where the recording names no language', null, 'en'],
  ])('serves %s as it is', async (_what, recorded, locale) => {
    recordedIn(recorded, locale)

    expect(await redirectOf(locale)).toBeNull()
  })

  it('keeps the query string', async () => {
    recordedIn('en', 'de')

    expect(await redirectOf('de', '?utm_source=x')).toEqual({
      url: '/meditations/7?utm_source=x',
      status: 302,
    })
  })

  it('never redirects inside a live-preview session', async () => {
    // The credential rides in the query, and a redirect would drop the session.
    preview.active = true
    recordedIn('en', 'de')

    expect(await redirectOf('de', '?live-preview=t')).toBeNull()
  })
})
