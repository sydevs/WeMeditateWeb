/**
 * Locale extraction from the URL.
 *
 * No `+` prefix on the filename: Vike loads every `+`-prefixed file under
 * `pages/` as a config file and fails the build when one exports neither
 * `route` nor `default`. See docs/rules/testing.md.
 */

import { describe, it, expect } from 'vitest'
import { onBeforeRoute } from './+onBeforeRoute'

/** A minimal `urlParsed`, enough for the hook's three reads. */
function ctx(pathname: string, search = '') {
  return {
    urlParsed: {
      href: `https://wemeditate.com${pathname}${search}`,
      pathname,
      searchOriginal: search || null,
    },
  } as never
}

function routeOf(pathname: string, search = '') {
  const result = onBeforeRoute(ctx(pathname, search))

  return {
    locale: result.pageContext.locale,
    path: new URL(result.pageContext.urlLogical).pathname,
  }
}

/** Vike stamps a thrown `redirect()` with the target it resolved. */
interface AbortError {
  _pageContextAbort?: { _urlRedirect?: { url: string; statusCode: number } }
}

/**
 * The redirect a path throws, read off the abort.
 *
 * `routeOf` returns before the throw, so a spec that asserts a target has to
 * catch the abort instead of calling the hook for its result.
 */
function redirectOf(pathname: string, search = '') {
  try {
    onBeforeRoute(ctx(pathname, search))
  } catch (error) {
    const target = (error as AbortError)._pageContextAbort?._urlRedirect

    if (!target) throw error

    const url = new URL(target.url)

    return { path: url.pathname, search: url.search, status: target.statusCode }
  }

  throw new Error(`${pathname} rendered instead of redirecting`)
}

describe('onBeforeRoute', () => {
  it('defaults to English with no prefix', () => {
    expect(routeOf('/about')).toEqual({ locale: 'en', path: '/about' })
  })

  it('maps the bare root to /index', () => {
    expect(routeOf('/')).toEqual({ locale: 'en', path: '/index' })
  })

  it('extracts a two-letter locale and strips it from the path', () => {
    expect(routeOf('/fr/about')).toEqual({ locale: 'fr', path: '/about' })
    expect(routeOf('/fa/map')).toEqual({ locale: 'fa', path: '/map' })
  })

  it('maps a locale root to /index', () => {
    expect(routeOf('/fr')).toEqual({ locale: 'fr', path: '/index' })
  })

  it('extracts a compound locale, region included', () => {
    expect(routeOf('/pt-BR/meditations/1')).toEqual({
      locale: 'pt-BR',
      path: '/meditations/1',
    })
    expect(routeOf('/en-AU/about')).toEqual({ locale: 'en-AU', path: '/about' })
  })

  it('redirects an explicit /en prefix to the bare path', () => {
    // English is served without a prefix, so /en/x is a permanent redirect.
    expect(redirectOf('/en/about')).toEqual({ path: '/about', search: '', status: 301 })
  })

  it('keeps the query string on that redirect', () => {
    expect(redirectOf('/en/about', '?x=1')).toMatchObject({ path: '/about', search: '?x=1' })
  })

  it('drops a trailing slash from the redirect target', () => {
    // Vike 301s a trailing slash before routing, so a server request never
    // reaches the hook carrying one. This pins the hook's own answer to
    // /about rather than the /about/ duplicate.
    expect(redirectOf('/en/about/')).toMatchObject({ path: '/about' })
  })

  it('sends /en to the home page, not to /index', () => {
    // /index is the routing spelling below. It renders the home page at a
    // second URL, whose own canonical is /, so a 301 must never point there.
    // /en/ costs a hop before this one: Vike normalizes the trailing slash
    // ahead of routing, so these targets are not #114's one-hop criterion.
    expect(redirectOf('/en')).toMatchObject({ path: '/' })
    expect(redirectOf('/en/')).toMatchObject({ path: '/' })
    expect(redirectOf('/en/index')).toMatchObject({ path: '/' })
  })

  it('sends a requested /index to the home URL of its locale', () => {
    expect(redirectOf('/index')).toMatchObject({ path: '/', status: 301 })
    expect(redirectOf('/index/')).toMatchObject({ path: '/' })
    expect(redirectOf('/fr/index')).toMatchObject({ path: '/fr', status: 301 })
    expect(redirectOf('/pt-BR/index')).toMatchObject({ path: '/pt-BR' })
  })

  it('301s /map/world to the bare /map, keeping the query and the locale', () => {
    expect(redirectOf('/map/world')).toEqual({ path: '/map', search: '', status: 301 })
    expect(redirectOf('/map/world/', '?x=1')).toMatchObject({ path: '/map', search: '?x=1' })
    expect(redirectOf('/fr/map/world')).toMatchObject({ path: '/fr/map', status: 301 })
  })

  it('takes one hop for /en/map/world, not a strip of /en and then the redirect', () => {
    expect(redirectOf('/en/map/world')).toEqual({ path: '/map', search: '', status: 301 })
  })

  it('301s only the bare /map/world, not a longer path that starts with it', () => {
    expect(routeOf('/map/world/nl').path).toBe('/map/world/nl')
    expect(routeOf('/map/world-x').path).toBe('/map/world-x')
  })

  it('still routes a locale root with a trailing slash', () => {
    // The spelling the hook invents must not be mistaken for a requested one.
    expect(routeOf('/fr/')).toEqual({ locale: 'fr', path: '/index' })
  })

  it('leaves /index under a deeper path alone', () => {
    expect(routeOf('/about/index')).toEqual({ locale: 'en', path: '/about/index' })
  })

  it('leaves a segment that only looks like a locale alone', () => {
    // `st` is not a SahajCloud locale, so /status/ is a path, not a prefix. It
    // then 404s through the route it really matched, rather than rendering
    // the site under an invented locale.
    expect(routeOf('/status/page')).toEqual({ locale: 'en', path: '/status/page' })
    expect(routeOf('/pt-br/about')).toEqual({ locale: 'en', path: '/pt-br/about' })
  })
})

/** Every route function under `pages/`, keyed by its file. */
const ROUTE_FUNCTIONS = import.meta.glob<{
  default: (pageContext: { urlPathname: string }) => unknown
}>('./**/+route.ts', { eager: true })

/** A route function's declared precedence. Vike reads an absent one as 0. */
function precedenceOf(claim: unknown): number {
  return claim !== null && typeof claim === 'object' && 'precedence' in claim
    ? Number(claim.precedence)
    : 0
}

/**
 * The route file Vike resolves a request to, given the path this hook leaves
 * the router.
 *
 * The ordering is `resolvePrecedence`'s, mirrored here because every candidate
 * for these paths is a route function and nothing else in the app would show
 * that the ordering is declared at all. The page route matches any depth, so
 * from here on several routes claim most of these URLs and the winner is the
 * whole answer.
 */
function routeWinning(pathname: string): string | null {
  const urlPathname = routeOf(pathname).path
  const claims = Object.entries(ROUTE_FUNCTIONS)
    .map(([file, route]) => ({ file, claim: route.default({ urlPathname }) }))
    .filter(({ claim }) => claim !== false)
    .sort((a, b) => precedenceOf(b.claim) - precedenceOf(a.claim))

  return claims[0]?.file ?? null
}

/** The route files that claim a request at all, winner or not. */
function routesClaiming(pathname: string): string[] {
  const urlPathname = routeOf(pathname).path

  return Object.entries(ROUTE_FUNCTIONS)
    .filter(([, route]) => route.default({ urlPathname }))
    .map(([file]) => file)
}

describe('onBeforeRoute with the route functions', () => {
  it('finds the route functions', () => {
    expect(Object.keys(ROUTE_FUNCTIONS)).toContain('./map/+route.ts')
  })

  it.each([
    ['/fr/meditations/105', './meditations/[id]/(full)/+route.ts'],
    ['/fr/meditations/105/embed', './meditations/[id]/embed/+route.ts'],
    ['/pt-BR/lectures/162', './lectures/[id]/(full)/+route.ts'],
    ['/ru/lectures/162/embed', './lectures/[id]/embed/+route.ts'],
    ['/de/map', './map/+route.ts'],
    ['/de/map/nl/amsterdam', './map/+route.ts'],
    ['/de/about', './[slug]/+route.ts'],
    ['/pt-BR/subtle-system/kundalini', './[slug]/+route.ts'],
  ])('routes %s under a real locale', (pathname, file) => {
    expect(routeWinning(pathname)).toBe(file)
  })

  // ⚠ The page route matches these too, at the depth it now takes, and loses
  // every one of them to its own route function. The loss is precedence and
  // nothing else: drop it and these resolve in an order no file states, with
  // the loser rendering the winner's "page not found" at a 200.
  it.each([
    ['/meditations/105', './meditations/[id]/(full)/+route.ts'],
    ['/meditations/105/embed', './meditations/[id]/embed/+route.ts'],
    ['/lectures/162', './lectures/[id]/(full)/+route.ts'],
    ['/map', './map/+route.ts'],
    ['/map/nl/amsterdam', './map/+route.ts'],
  ])('resolves %s to its own route and not to the page route', (pathname, file) => {
    expect(routesClaiming(pathname)).toContain('./[slug]/+route.ts')
    expect(routeWinning(pathname)).toBe(file)
  })

  // A numeric id is the detail route's whole claim, so a page nested under a
  // section slugged `meditations` is reachable — it used to 404 inside the
  // meditation route.
  it('routes a non-numeric path under a collection name to the page route', () => {
    expect(routeWinning('/meditations/first-experience')).toBe('./[slug]/+route.ts')
    expect(routesClaiming('/meditations/first-experience')).toEqual(['./[slug]/+route.ts'])
  })

  // A prefix this hook does not strip is not a locale, so the path under it is
  // an ordinary page path. `+data.ts` reads its terminal slug and either 404s
  // or 302s to the one address that page answers at.
  it.each([
    '/zz/meditations/105',
    '/zz/lectures/162',
    '/zz/map',
    '/zz/map/nl/amsterdam',
    '/zz/about',
  ])('leaves %s to the page route, not to a second address', (pathname) => {
    expect(routeWinning(pathname)).toBe('./[slug]/+route.ts')
  })
})
