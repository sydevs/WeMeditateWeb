/**
 * What the Pages data hook does before it renders a document.
 *
 * No `+` prefix on the filename: Vike loads every `+`-prefixed file under
 * `pages/` as a config file. See docs/rules/testing.md.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PageContextServer } from 'vike/types'

const getPageBySlug = vi.fn()
const getPageLocaleStatus = vi.fn()
const settings = {
  homePage: null as { slug: string } | null,
  availableLocales: ['en'] as string[],
  audiences: [],
  // `getWebConfig` always returns an array here, so the head reads one.
  knowledgePages: [],
}

vi.mock('@/server/sahajcloud', () => ({
  getPageBySlug: (...args: unknown[]) => getPageBySlug(...args),
  getPageLocaleStatus: (...args: unknown[]) => getPageLocaleStatus(...args),
}))
vi.mock('@/server/site-context', () => ({
  loadSiteContext: async () => ({ settings, t: () => '' }),
}))
/** Flipped per test: the redirect below must never fire under live preview. */
const preview = { active: false, scope: null, token: null }

vi.mock('@/server/live-preview', () => ({
  loadLivePreview: async () => preview,
  previewArgs: () => ({ preview: preview.active }),
}))
vi.mock('@/server/content-index', () => ({
  resolveContentIndexBlocks: async (content: unknown) => content,
}))

const { data } = await import('./+data')

/** Vike stamps a thrown `redirect()` with the target it resolved. */
interface AbortError {
  _pageContextAbort?: { _urlRedirect?: { url: string; statusCode: number } }
}

/**
 * A request for one slug. `path` is the address asked for, which is the
 * terminal slug's own only at depth one, and carries no locale prefix:
 * `+onBeforeRoute` strips it before `data()` runs.
 */
function request(
  slug: string,
  locale: string,
  options: { path?: string; search?: string } = {},
): PageContextServer {
  const path = options.path ?? (slug === 'index' ? '/index' : `/${slug}`)
  const search = options.search ?? ''

  return {
    locale,
    routeParams: { slug },
    urlPathname: path,
    urlParsed: {
      origin: 'https://wemeditate.com',
      href: `https://wemeditate.com${path}${search}`,
      searchOriginal: search || null,
    },
  } as unknown as PageContextServer
}

/** The redirect a request throws, or `null` when it renders instead. */
async function redirectOf(
  slug: string,
  locale = 'en',
  options: { path?: string; search?: string } = {},
) {
  try {
    await data(request(slug, locale, options))
  } catch (error) {
    const target = (error as AbortError)._pageContextAbort?._urlRedirect

    if (!target) throw error

    const { pathname, search } = new URL(target.url)

    return { url: `${pathname}${search}`, status: target.statusCode }
  }

  return null
}

/** Whether the request renders the 404 state: a `render()` abort, which is not a redirect. */
async function renders404(slug: string, locale = 'en', options: { path?: string } = {}) {
  try {
    await data(request(slug, locale, options))
  } catch (error) {
    const abort = (
      error as { _pageContextAbort?: { _urlRedirect?: unknown; abortStatusCode?: number } }
    )._pageContextAbort

    return abort?.abortStatusCode === 404 && abort._urlRedirect === undefined
  }

  return false
}

beforeEach(() => {
  settings.homePage = null
  settings.availableLocales = ['en']
  preview.active = false
  getPageBySlug.mockResolvedValue({ id: 7, slug: 'about', path: 'about', content: [] })
  getPageLocaleStatus.mockResolvedValue({})
})

describe('Pages data', () => {
  it('serves an ordinary page at its own slug', async () => {
    expect(await redirectOf('about')).toBeNull()
  })

  it('reads a native-letter slug rather than 404ing it', async () => {
    // SahajCloud#1269 keeps native letters in every `slugField`, so this is
    // what a German page's URL now carries. The slug gate used to refuse it,
    // and `render(404)` meant the page did not exist at any address.
    getPageBySlug.mockResolvedValue({ id: 8, slug: 'über-uns', content: [] })

    expect(await redirectOf('über-uns')).toBeNull()
    expect(getPageBySlug).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'über-uns', locale: 'en' }),
    )
  })

  it('redirects the home document away from its own slug', async () => {
    // `homePage` already answers at `/`. Serving it at `/welcome` too would
    // put one document at two URLs, which is #114's shape at a second URL.
    settings.homePage = { slug: 'welcome' }

    expect(await redirectOf('welcome')).toEqual({ url: '/', status: 302 })
  })

  it('redirects to the home URL of the requested locale', async () => {
    settings.homePage = { slug: 'welcome' }

    expect(await redirectOf('welcome', 'fr')).toEqual({ url: '/fr', status: 302 })
  })

  it('redirects even when that document is unpublished in the locale', async () => {
    // A 404 here would advertise the home page as missing at a URL that is
    // simply the wrong one for it.
    settings.homePage = { slug: 'welcome' }
    getPageBySlug.mockResolvedValue(null)

    expect(await redirectOf('welcome')).toMatchObject({ url: '/' })
  })

  it('leaves every slug alone while `homePage` carries none', async () => {
    // The live config's home document has an empty slug, so no URL collides.
    settings.homePage = { slug: '' }

    expect(await redirectOf('about')).toBeNull()
  })

  it('does not redirect `/` to itself when the home page is slugged `index`', async () => {
    // `/` routes as `index`, so a home document an editor slugged `index`
    // would match the self-redirect above and loop the site's front page.
    settings.homePage = { slug: 'index' }
    getPageBySlug.mockResolvedValue({ id: 1, slug: 'index', path: 'index', content: [] })

    expect(await redirectOf('index')).toBeNull()
  })

  it('serves `/` itself when the home document has a slug of its own', async () => {
    // `/` reads whatever `homePage` names, so that document's `path` is its own
    // slug. Sending `/` there would hand the request straight back to the
    // self-redirect above, and the site's front page would answer a loop.
    settings.homePage = { slug: 'welcome' }
    getPageBySlug.mockResolvedValue({ id: 1, slug: 'welcome', path: 'welcome', content: [] })

    expect(await redirectOf('index')).toBeNull()
  })

  it('serves a nested page at the address SahajCloud composed for it', async () => {
    getPageBySlug.mockResolvedValue({ id: 9, slug: 'kundalini', path: 'subtle-system/kundalini' })

    expect(await redirectOf('kundalini', 'en', { path: '/subtle-system/kundalini' })).toBeNull()
  })

  // The route keys on the terminal slug alone, so a flat or wrong ancestry
  // still finds the page.
  it.each([
    ['a flat path', '/kundalini'],
    ['the wrong ancestry', '/wrong/kundalini'],
    ['a trailing slash on the wrong ancestry', '/wrong/kundalini/'],
  ])('redirects %s to the canonical address, temporarily', async (_label, path) => {
    getPageBySlug.mockResolvedValue({ id: 9, slug: 'kundalini', path: 'subtle-system/kundalini' })

    expect(await redirectOf('kundalini', 'en', { path })).toEqual({
      url: '/subtle-system/kundalini',
      status: 302,
    })
  })

  it('keeps the locale prefix and the whole query string on that redirect', async () => {
    getPageBySlug.mockResolvedValue({ id: 9, slug: 'kundalini', path: 'subtle-system/kundalini' })

    expect(
      await redirectOf('kundalini', 'fr', { path: '/kundalini', search: '?utm_source=x&a=b' }),
    ).toEqual({
      url: '/fr/subtle-system/kundalini?utm_source=x&a=b',
      status: 302,
    })
  })

  it('keeps the query string on the home-document redirect too', async () => {
    settings.homePage = { slug: 'welcome' }

    expect(await redirectOf('welcome', 'en', { search: '?utm_source=x' })).toEqual({
      url: '/?utm_source=x',
      status: 302,
    })
  })

  // ⚠ The credential rides in the query string of the URL the panel opened —
  // see `+data.ts`.
  it('never redirects the live-preview boot', async () => {
    preview.active = true
    getPageBySlug.mockResolvedValue({ id: 9, slug: 'kundalini', path: 'subtle-system/kundalini' })

    expect(
      await redirectOf('kundalini', 'en', { path: '/kundalini', search: '?live-preview=t' }),
    ).toBeNull()
  })

  it('leaves a page SahajCloud composed no address for where it is', async () => {
    // An ancestor chain it could not resolve answers `path: null`. Redirecting
    // to `/null` would be worse than serving the page where it was asked for.
    getPageBySlug.mockResolvedValue({ id: 9, slug: 'kundalini', path: null })

    expect(await redirectOf('kundalini', 'en', { path: '/wrong/kundalini' })).toBeNull()
  })

  // ⚠ `+onBeforeRoute`'s 301 away from a requested `/index` anchors on the
  // whole pathname, so this arrives with the terminal slug `index` and is not
  // the root. Keying the home page on that slug served it at every such URL.
  it('does not serve the home page at a deeper path ending in `index`', async () => {
    settings.homePage = { slug: 'welcome' }
    getPageBySlug.mockResolvedValue(null)

    await expect(data(request('index', 'en', { path: '/anything/index' }))).rejects.toThrow()
    expect(getPageBySlug).toHaveBeenLastCalledWith(expect.objectContaining({ slug: 'index' }))
  })

  it('reads `/` through the same page read as any slug, not from the config', async () => {
    settings.homePage = { slug: '' }
    getPageBySlug.mockResolvedValue({ id: 1, slug: '', content: [] })

    const result = await data(request('index', 'fr'))

    expect(getPageBySlug).toHaveBeenLastCalledWith(
      expect.objectContaining({ slug: '', locale: 'fr' }),
    )
    expect(getPageLocaleStatus).toHaveBeenLastCalledWith({ slug: '' })
    expect(result.page).toMatchObject({ id: 1 })
  })
})

describe('a page the reader’s language has no published translation of', () => {
  beforeEach(() => {
    settings.availableLocales = ['en', 'it']
    getPageBySlug.mockResolvedValue(null)
    getPageLocaleStatus.mockResolvedValue({ en: 'published' })
  })

  it('answers 302 to the English address, not a 404', async () => {
    // A 301 would be cached, so publishing the translation later could not change where the
    // address lands.
    expect(await redirectOf('about', 'it')).toEqual({ url: '/about', status: 302 })
  })

  it('keeps the whole query string', async () => {
    expect(await redirectOf('about', 'it', { search: '?utm_source=x&utm_medium=y' })).toEqual({
      url: '/about?utm_source=x&utm_medium=y',
      status: 302,
    })
  })

  it('keeps a nested page’s whole address', async () => {
    expect(await redirectOf('kundalini', 'it', { path: '/subtle-system/kundalini' })).toEqual({
      url: '/subtle-system/kundalini',
      status: 302,
    })
  })

  it('is the hop a language link to this locale reaches', async () => {
    // `useSiteNav` links every offered language to the current path, and `Link` spells it
    // `/it/about`; `+onBeforeRoute` strips the prefix, and this is what then answers.
    expect(await redirectOf('about', 'it')).toMatchObject({ url: '/about' })
  })

  it('answers 404 where the status read failed', async () => {
    // `getPageLocaleStatus` answers `{}` on failure: nothing is known, so nothing is claimed.
    getPageLocaleStatus.mockResolvedValue({})

    expect(await renders404('about', 'it')).toBe(true)
  })

  it('answers 404 where English is published but the site does not offer it', async () => {
    settings.availableLocales = ['it']

    expect(await renders404('about', 'it')).toBe(true)
  })

  it('answers 404 where English is not published either', async () => {
    getPageLocaleStatus.mockResolvedValue({ it: 'draft' })

    expect(await renders404('about', 'it')).toBe(true)
  })

  it('answers 404 for English itself, which has nothing to fall back to', async () => {
    expect(await renders404('about', 'en')).toBe(true)
  })

  it('answers 404 inside a live-preview session, which keeps its credential', async () => {
    preview.active = true

    expect(await renders404('about', 'it')).toBe(true)
  })

  it('adds no second SahajCloud read', async () => {
    await redirectOf('about', 'it')

    expect(getPageLocaleStatus).toHaveBeenCalledTimes(1)
    expect(getPageBySlug).toHaveBeenCalledTimes(1)
  })
})

describe('a front page the reader’s language has not published', () => {
  // `getWebConfig` nulls `homePage` when the relationship arrives as a bare id.
  beforeEach(() => {
    settings.availableLocales = ['en', 'ru']
    settings.homePage = null
  })

  it('answers 302 from `/ru` to `/`, keeping the query string', async () => {
    expect(await redirectOf('index', 'ru', { search: '?utm_source=x' })).toEqual({
      url: '/?utm_source=x',
      status: 302,
    })
  })

  it('serves `/ru` where the home page is published in Russian', async () => {
    settings.homePage = { slug: 'welcome' }
    getPageBySlug.mockResolvedValue({ id: 1, slug: 'welcome', path: 'welcome', content: [] })

    expect(await redirectOf('index', 'ru')).toBeNull()
  })

  it('answers 404 for `/` itself, which would loop', async () => {
    expect(await renders404('index', 'en')).toBe(true)
  })

  it('answers 404 where the site does not offer English', async () => {
    settings.availableLocales = ['ru']

    expect(await renders404('index', 'ru')).toBe(true)
  })

  it('answers 404 inside a live-preview session', async () => {
    preview.active = true

    expect(await renders404('index', 'ru')).toBe(true)
  })
})
