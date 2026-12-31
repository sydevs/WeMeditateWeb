/**
 * Locale extraction from the URL.
 *
 * No `+` prefix on the filename: Vike loads every `+`-prefixed file under
 * `pages/` as a config file and fails the build when one exports neither
 * `route` nor `default`. See docs/rules/testing.md.
 */

import { describe, it, expect } from 'vitest'
import { onBeforeRoute } from './+onBeforeRoute'

const ORIGIN = 'https://wemeditate.com'

/**
 * A minimal `urlParsed`, enough for the hook's three reads. `origin` is empty for the browser,
 * where Vike's `href` is a bare path.
 */
function ctx(pathname: string, search = '', origin = ORIGIN) {
  return {
    urlParsed: {
      href: `${origin}${pathname}${search}`,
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
 * The redirect a path throws, as the abort carries it.
 *
 * `routeOf` returns before the throw, so a spec that asserts a target has to
 * catch the abort instead of calling the hook for its result.
 */
function thrownRedirect(pathname: string, search = '', origin = ORIGIN) {
  try {
    onBeforeRoute(ctx(pathname, search, origin))
  } catch (error) {
    const target = (error as AbortError)._pageContextAbort?._urlRedirect

    if (!target) throw error

    return target
  }

  throw new Error(`${pathname} rendered instead of redirecting`)
}

/** The target's parts, which `new URL` has already encoded. */
function redirectOf(pathname: string, search = '') {
  const target = thrownRedirect(pathname, search)
  const url = new URL(target.url, ORIGIN)

  return { path: url.pathname, search: url.search, status: target.statusCode }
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

  it('spells a native-letter slug percent-encoded in the Location it throws', () => {
    // `pathname` arrives decoded; a raw Cyrillic path would make `Headers` throw on the response.
    expect(thrownRedirect('/en/софия', '?x=1').url).toBe('/%D1%81%D0%BE%D1%84%D0%B8%D1%8F?x=1')
  })

  it.each([
    ['on the Worker', ORIGIN],
    ['in the browser, where Vike’s href has no origin', ''],
  ])('answers a path %s', (_where, origin) => {
    // A target that starts `/` is a client-side navigation and any other a full page load, and a
    // hook that throws a plain error, as `new URL` does on a bare path, renders the error page.
    expect(thrownRedirect('/en/about', '?x=1', origin).url).toBe('/about?x=1')
    expect(thrownRedirect('/index', '', origin).url).toBe('/')
    expect(thrownRedirect('/fr/index', '', origin).url).toBe('/fr')
    expect(thrownRedirect('/map/world', '', origin).url).toBe('/map')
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

/** Every route file that claims a request, with what it returned. */
function claimsFor(pathname: string): { file: string; claim: unknown }[] {
  const urlPathname = routeOf(pathname).path

  return Object.entries(ROUTE_FUNCTIONS)
    .map(([file, route]) => ({ file, claim: route.default({ urlPathname }) }))
    .filter(({ claim }) => claim !== false)
}

/** The route files that claim a request at all, winner or not. */
function routesClaiming(pathname: string): string[] {
  return claimsFor(pathname).map(({ file }) => file)
}

/** A route function's declared precedence. Vike reads an absent one as 0. */
function precedenceOf(claim: unknown): number {
  return claim !== null && typeof claim === 'object' && 'precedence' in claim
    ? Number(claim.precedence)
    : 0
}

describe('onBeforeRoute with the route functions', () => {
  it('finds the route functions', () => {
    expect(Object.keys(ROUTE_FUNCTIONS)).toContain('./map/+route.ts')
  })

  // ⚠ The page route claims these too, at the depth it now takes. What hands
  // each one to its own route function is precedence and nothing else: drop it
  // and they resolve in an order no file states, with the loser rendering the
  // winner's "page not found" at a 200.
  it.each([
    ['/fr/meditations/105', './meditations/[id]/(full)/+route.ts'],
    ['/fr/meditations/105/embed', './meditations/[id]/embed/+route.ts'],
    ['/pt-BR/lectures/162', './lectures/[id]/(full)/+route.ts'],
    ['/ru/lectures/162/embed', './lectures/[id]/embed/+route.ts'],
    ['/de/map', './map/+route.ts'],
    ['/map', './map/+route.ts'],
    ['/map/nl/amsterdam', './map/+route.ts'],
  ])('ranks the page route under %s’s own route', (pathname, file) => {
    const claims = claimsFor(pathname)
    const page = claims.find((claim) => claim.file === './[slug]/+route.ts')
    const owner = claims.find((claim) => claim.file === file)

    expect(page).toBeDefined()
    expect(owner).toBeDefined()
    expect(precedenceOf(page?.claim)).toBeLessThan(precedenceOf(owner?.claim))
  })

  it.each([
    ['/de/about', './[slug]/+route.ts'],
    ['/pt-BR/subtle-system/kundalini', './[slug]/+route.ts'],
    // A numeric id is the detail route's whole claim, so a page nested under a
    // section slugged `meditations` is reachable rather than 404ing inside the
    // meditation route.
    ['/meditations/first-experience', './[slug]/+route.ts'],
    // A prefix this hook does not strip is not a locale, so the path under it
    // is an ordinary page path. `+data.ts` reads its terminal slug and either
    // 404s or 302s to the one address that page answers at.
    ['/zz/meditations/105', './[slug]/+route.ts'],
    ['/zz/map/nl/amsterdam', './[slug]/+route.ts'],
    ['/zz/about', './[slug]/+route.ts'],
  ])('leaves %s to the page route alone', (pathname, file) => {
    expect(routesClaiming(pathname)).toEqual([file])
  })
})
