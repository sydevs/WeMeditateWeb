/**
 * Where the full meditation route sends a request for another language than the recording's.
 *
 * No `+` prefix on the filename: Vike loads every `+`-prefixed file under `pages/` as a config
 * file. See docs/rules/testing.md.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PageContextServer } from 'vike/types'

const loadMeditation = vi.fn()
const settings = { availableLocales: ['en', 'de', 'fr'] as string[], knowledgePages: [] }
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
    routeParams: { id: '7' },
    urlPathname: '/meditations/7',
    urlParsed: {
      origin: 'https://wemeditate.com',
      href: `https://wemeditate.com/meditations/7${search}`,
      searchOriginal: search || null,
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
function recordedIn(recorded: string, locale: string) {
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
  it('sends another language to the English address of an English recording', async () => {
    recordedIn('en', 'de')

    expect(await redirectOf('de')).toEqual({ url: '/meditations/7', status: 302 })
  })

  it('sends another language to the recording’s own address when the site offers it', async () => {
    recordedIn('de', 'fr')

    expect(await redirectOf('fr')).toEqual({ url: '/de/meditations/7', status: 302 })
  })

  it('sends English to the recording’s own language, too', async () => {
    recordedIn('de', 'en')

    expect(await redirectOf('en')).toEqual({ url: '/de/meditations/7', status: 302 })
  })

  it('falls to English where the recording’s language is not offered', async () => {
    recordedIn('ru', 'fr')

    expect(await redirectOf('fr')).toEqual({ url: '/meditations/7', status: 302 })
  })

  it('does not redirect English to itself where the recording’s language is not offered', async () => {
    recordedIn('ru', 'en')

    expect(await redirectOf('en')).toBeNull()
  })

  it('treats a recording with no language as one nobody offers: English', async () => {
    // `locale` is required upstream, but a read that drops it must not strand a reader on a
    // non-English address with no recording language to send them to.
    loadMeditation.mockResolvedValue({
      meditation: { id: 7, title: 'Morning' },
      musicTracks: [],
      locale: 'de',
      id: '7',
    })

    expect(await redirectOf('de')).toEqual({ url: '/meditations/7', status: 302 })

    loadMeditation.mockResolvedValue({
      meditation: { id: 7, title: 'Morning', locale: null },
      musicTracks: [],
      locale: 'en',
      id: '7',
    })

    expect(await redirectOf('en')).toBeNull()
  })

  it('serves the recording’s own address', async () => {
    recordedIn('de', 'de')

    expect(await redirectOf('de')).toBeNull()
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
