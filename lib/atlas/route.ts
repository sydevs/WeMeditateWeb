/**
 * Resolves an atlas route — the `/nl/amsterdam` string under this site's `/map` prefix — to the
 * region, event or atlas root it names. Pure and env-free: it decides what to read, and
 * {@link getAtlasSeo} does the read.
 *
 * ⚠ A deliberate port, not an independent implementation, mirrored from `parseAtlasRoute` in
 * SahajCloud (`src/endpoints/atlas/seo/atlasRoute.ts`), which mirrors `resolveStack` in
 * SahajAtlasWeb (`src/lib/shape/path.ts`). All three must agree on what a route is of, or a page's
 * canonical describes a different document than its body. Change this only in step with the other
 * two, and note it parses locally because the answer decides whether to call at all.
 */

/**
 * Words that never name a region, dropped wherever they appear. `search` through `correct` are the
 * widget's own routed views and `preview` its live-preview boot route, so dropping one leaves the
 * entity the page is about, and `/calendar/week` is the root as `/calendar` is. `events`, `areas`,
 * `regions` and `venues` are legacy Atlas prefixes with no view of their own, so dropping them
 * resolves an old inbound link to the document its modern route does, and `world` is the world
 * list's own spelling, the root for a client with no home region.
 *
 * ⚠ SahajCloud owns the set: `route.test.ts` pins it to `reservedSegments` in the copied URL
 * contract (`atlas-url-contract.json`), and the widget spells it `RESERVED_SLUGS`.
 */
export const ATLAS_RESERVED_SEGMENTS: ReadonlySet<string> = new Set([
  'search',
  'calendar',
  'week',
  'filters',
  'register',
  'share',
  'online',
  'add',
  'correct',
  'preview',
  'events',
  'areas',
  'regions',
  'venues',
  'world',
])

/**
 * Longest route this function will parse, matching the endpoint's own
 * ceiling. Far above any real route: the deepest region chain is four
 * levels (country, region, city, venue), plus an event ID.
 */
export const MAX_ATLAS_ROUTE_LENGTH = 512

/** Ceiling on segment count, for the same reason. Real routes use at most five. */
const MAX_ATLAS_ROUTE_SEGMENTS = 12

/** Largest event ID this function accepts: Postgres `int4`, the column type. */
const MAX_EVENT_ID = 2147483647

/**
 * What a route names. `region` and `event` are keyed by the terminal segment alone, which is the
 * widget's and the endpoint's rule: a region slug is globally unique and an event id needs no
 * ancestry. Everything before it is ancestry, the part of a URL that goes stale when a region
 * moves or a country is re-slugged, so ignoring it keeps an old inbound link resolving — and the
 * answer's `route` and `canonical` name the URL to redirect to. Refusing it would 404 every link
 * into a restructured subtree.
 */
export type AtlasRouteTarget =
  { kind: 'root' } | { kind: 'region'; slug: string } | { kind: 'event'; id: number }

/** Decode one segment, tolerating a malformed `%` escape (returns it unchanged). */
function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

/**
 * One spelling of an atlas route: raw Unicode, NFC, never percent-encoded. Vike hands the path
 * over decoded, SahajCloud's `webPath` is raw, and a caller may still hold the encoded form, so
 * decoding each segment here once means the `?route=` read upstream can never double-encode. A
 * decoded `/` stays encoded, so a segment cannot split in two.
 *
 * ⚠ **Call this at the boundary only** — {@link matchMapRoute} is the one that runs it. A second
 * pass is not a no-op: `/bg/%25D1%2581` decodes to `%D1%81` on the first pass and to `с` on the
 * next, so the route a visitor asked for silently becomes another one.
 */
export function canonicalAtlasRoute(route: string): string {
  const segments = route
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      const decoded = safeDecode(segment)

      return (decoded.includes('/') ? segment : decoded).normalize('NFC')
    })

  return segments.length === 0 ? '/' : `/${segments.join('/')}`
}

/**
 * What a route names — a region, an event, or the atlas root — or `null` when
 * the string is not a route at all.
 *
 * A route reducing to no segments is the root, since a view of the root is
 * still the root. `null` is reserved for a string to refuse: over
 * {@link MAX_ATLAS_ROUTE_LENGTH}, carrying a query, fragment or whitespace, or
 * over the segment cap. Collapsing those into the root would answer a
 * malformed URL with a real page.
 */
export function parseAtlasRoute(route: string): AtlasRouteTarget | null {
  if (typeof route !== 'string' || route.length > MAX_ATLAS_ROUTE_LENGTH) {
    return null
  }

  // A query or fragment is the host page's own, not part of the atlas route.
  // Refuse rather than guess which half was meant.
  if (/[?#\s]/.test(route)) {
    return null
  }

  const raw = route.split('/').filter(Boolean).map(safeDecode)

  // Measured before reserved words are dropped, so a route of twenty
  // `/search` segments stays unparseable instead of reducing to the root. A
  // caller sending nonsense has not named a landing page.
  if (raw.length > MAX_ATLAS_ROUTE_SEGMENTS) {
    return null
  }

  const segments = raw.filter((segment) => !ATLAS_RESERVED_SEGMENTS.has(segment.toLowerCase()))

  if (segments.length === 0) {
    return { kind: 'root' }
  }

  const terminal = segments[segments.length - 1]

  if (/^\d+$/.test(terminal)) {
    const id = Number(terminal)

    return id > 0 && id <= MAX_EVENT_ID ? { kind: 'event', id } : null
  }

  return { kind: 'region', slug: terminal }
}

/**
 * The path prefix this site serves the atlas under.
 *
 * Shared by the Vike route matcher, the sitemap, and the widget's
 * `routing=path` configuration, so all three agree on where the atlas lives.
 */
export const MAP_PREFIX = '/map'

/**
 * Matches an incoming URL against the `/map` routes and returns the atlas route it carries — `/map`
 * is `'/'`, `/map/nl/amsterdam` is `'/nl/amsterdam'` — or `false` where the URL is not this site's.
 *
 * Depth is variable, zero to five segments, which is why `pages/map/` uses a route function rather
 * than a filesystem route. No locale prefix, for the reason `matchDocumentRoute` takes none:
 * `+onBeforeRoute` strips a real one before the router runs, so `/zz/map` must 404 rather than
 * serve the atlas at a second address.
 */
export function matchMapRoute(
  urlPathname: string,
): { routeParams: { atlasRoute: string } } | false {
  const match = urlPathname.match(/^\/map(\/.*)?$/)

  if (!match) {
    return false
  }

  // `/map`, `/map/` and `/map` with a trailing slash all mean the atlas root.
  const rest = (match[1] ?? '').replace(/\/+$/, '')

  return { routeParams: { atlasRoute: canonicalAtlasRoute(rest) } }
}
