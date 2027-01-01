import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PageContextServer } from 'vike/types'
import type { Locale } from '@/types/sahajcloud'

const preview = { active: false }
const loadSiteContext = vi.fn()

vi.mock('./live-preview', () => ({ loadLivePreview: async () => preview }))
vi.mock('./site-context', () => ({ loadSiteContext: () => loadSiteContext() }))

const { redirectToLocale } = await import('./locale-redirect')

/** A request in `locale`; `+onBeforeRoute` has stripped the prefix off `urlPathname` already. */
function request(locale: Locale, urlPathname: string, search = ''): PageContextServer {
  return {
    locale,
    urlPathname,
    urlParsed: { href: `https://wemeditate.com${urlPathname}${search}` },
  } as unknown as PageContextServer
}

beforeEach(() => {
  preview.active = false
  loadSiteContext.mockReset().mockResolvedValue({})
})

describe('redirectToLocale', () => {
  it.each<[string, Locale, string, string]>([
    ['the same address in English', 'en', '/a/about', '/a/about?utm_source=x&a=b'],
    ['the same address in another language', 'de', '/a/about', '/de/a/about?utm_source=x&a=b'],
    // The router spells the front page `/index`, which is no address of ours.
    ['the front page from the front page', 'en', '/index', '/?utm_source=x&a=b'],
  ])('throws a 302 to %s, query string kept', async (_what, target, path, url) => {
    await expect(
      redirectToLocale(request('fr', path, '?utm_source=x&a=b'), target),
    ).rejects.toMatchObject({ _pageContextAbort: { _urlRedirect: { url, statusCode: 302 } } })
  })

  it.each<Locale>(['en', 'de'])(
    'does nothing where the request is already in %s',
    async (locale) => {
      await expect(redirectToLocale(request(locale, '/about'), locale)).resolves.toBeUndefined()
    },
  )

  it('lets the 404 for a locale the site does not offer win', async () => {
    loadSiteContext.mockRejectedValue(new Error('not offered'))

    await expect(redirectToLocale(request('fr', '/about'), 'en')).rejects.toThrow('not offered')
  })

  it('does nothing in live preview, where an editor stays on the language they are editing', async () => {
    preview.active = true

    await expect(redirectToLocale(request('fr', '/about'), 'en')).resolves.toBeUndefined()
  })
})
