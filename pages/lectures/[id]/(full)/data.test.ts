/**
 * What the full lecture route does with a lecture nobody has translated, and when it does not.
 *
 * No `+` prefix on the filename: Vike loads every `+`-prefixed file under `pages/` as a config
 * file. See docs/rules/testing.md.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PageContextServer } from 'vike/types'

const getLecture = vi.fn()
const preview = { active: false, scope: null, token: null }
const site = { settings: { availableLocales: ['en', 'de'] }, t: () => '' }

vi.mock('@/server/sahajcloud', () => ({
  getLecture: (...args: unknown[]) => getLecture(...args),
}))
vi.mock('@/server/site-context', () => ({
  loadSiteContext: async (pageContext: PageContextServer) => {
    // The real one 404s a locale the site does not offer, and takes two reads to find out, so it
    // settles after the lecture's one.
    if (!site.settings.availableLocales.includes(pageContext.locale)) {
      await new Promise((resolve) => setTimeout(resolve, 5))

      throw render(404, 'unoffered')
    }

    return site
  },
}))
vi.mock('@/server/live-preview', () => ({
  loadLivePreview: async () => preview,
  previewArgs: () => ({ preview: preview.active }),
}))

const { render } = await import('vike/abort')
const { data } = await import('./+data')

/** A request for lecture 5 in `locale`. */
function request(locale: string, search = ''): PageContextServer {
  const prefix = locale === 'en' ? '' : `/${locale}`

  return {
    locale,
    routeParams: { id: '5' },
    urlPathname: '/lectures/5',
    urlParsed: {
      origin: 'https://wemeditate.com',
      href: `https://wemeditate.com${prefix}/lectures/5${search}`,
    },
  } as unknown as PageContextServer
}

const lecture = (title: string | null) => ({
  id: 5,
  type: 'full',
  title,
  metadata: { hlsUrl: 'https://v.test/a.m3u8' },
})

beforeEach(() => {
  getLecture.mockReset().mockResolvedValue(lecture('Vortrag'))
  preview.active = false
  site.settings.availableLocales = ['en', 'de']
})

describe('the full lecture route', () => {
  it('answers 302 to the English address, query kept, when the title is not written there', async () => {
    getLecture.mockResolvedValue(lecture(null))

    await expect(data(request('de', '?utm_source=x'))).rejects.toMatchObject({
      _pageContextAbort: {
        _urlRedirect: { url: 'https://wemeditate.com/lectures/5?utm_source=x', statusCode: 302 },
      },
    })
  })

  it('reads the lecture once, with the fallback off, so the check costs no request', async () => {
    getLecture.mockResolvedValue(lecture('  '))

    await expect(data(request('de'))).rejects.toMatchObject({
      _pageContextAbort: { _urlRedirect: { statusCode: 302 } },
    })
    expect(getLecture).toHaveBeenCalledTimes(1)
    expect(getLecture).toHaveBeenCalledWith(
      expect.objectContaining({ locale: 'de', fallbackLocale: 'none' }),
    )
  })

  it('renders in its own locale, with a self-referential canonical', async () => {
    const page = await data(request('de'))

    expect(page.seo.canonical).toBe('https://wemeditate.com/de/lectures/5')
  })

  it('never redirects English, which would loop, and leaves the fallback on', async () => {
    getLecture.mockResolvedValue(lecture(null))

    await expect(data(request('en'))).resolves.toBeDefined()
    expect(getLecture.mock.calls[0][0].fallbackLocale).toBeUndefined()
  })

  it('never redirects inside a live-preview session, and leaves the fallback on', async () => {
    preview.active = true
    getLecture.mockResolvedValue(lecture(null))

    await expect(data(request('de'))).resolves.toBeDefined()
    expect(getLecture.mock.calls[0][0].fallbackLocale).toBeUndefined()
  })

  it('answers 404, not 302, for a locale the site does not offer, though the lecture settles first', async () => {
    site.settings.availableLocales = ['en']
    getLecture.mockResolvedValue(lecture(null))

    await expect(data(request('de'))).rejects.toMatchObject({
      _pageContextAbort: { abortStatusCode: 404 },
    })
  })
})
