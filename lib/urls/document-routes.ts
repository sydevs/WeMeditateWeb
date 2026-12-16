/**
 * Single source of truth for the web app's document routes, in both directions:
 * - building a path from a collection and a document ({@link documentHref}), and
 * - matching an incoming URL back to its route params ({@link matchDocumentRoute}).
 *
 * `documentHref` is used by the RichText renderer (internal links and inline
 * relationship nodes), and reused by the `showcase` and `content-index`
 * blocks. `matchDocumentRoute` is used by the meditation and lecture
 * `+route.ts` files, and {@link matchPageRoute} by the page route. Keeping the
 * mapping in one place means a new route (for example, lectures, albums) gets
 * wired up by editing a single table, instead of hunting through converters —
 * and it is what makes the page route's precedence over the other two readable
 * beside the patterns it has to lose to.
 *
 * A collection with no public web route (forms, app-cards), or a
 * document that lacks the field needed to build a link (an unpublished
 * page returns as a bare id with no slug), returns `null`. Callers
 * degrade gracefully: they render the link text unwrapped, instead of
 * emitting a dead `/undefined`.
 *
 * A `forms` reference never becomes a path, and it is not a degraded link
 * either: RichText renders the form inline through `FormBuilder`, which is why
 * that reference is handled before this mapper is consulted.
 */

import { isPopulated } from '@/lib/content/payload-relationships'

/** PayloadCMS collection slugs that can be referenced from rich text. */
type RelationTo = 'pages' | 'meditations' | 'lectures' | 'albums' | 'app-cards' | 'forms'

/**
 * A SahajCloud relationship value, which may be a fully populated document or a bare
 * id (number/string) depending on the read depth and publish state.
 */
export type RelationValue = number | string | { id?: number | string; path?: string | null }

/** Extract a document id from a relationship value (populated object or bare id). */
export function refId(value: RelationValue | null | undefined): string | null {
  if (typeof value === 'number' || typeof value === 'string') {
    return String(value)
  }
  if (isPopulated(value) && value.id != null) {
    return String(value.id)
  }

  return null
}

/**
 * Extract a page's nested path — `subtle-system/kundalini`, no leading slash
 * and no locale — from a populated relationship value.
 *
 * `path` and not `webPath`, its neighbour upstream: `webPath` carries the
 * locale prefix, and everything downstream of this adds its own through
 * `localeHref`. A prefixed value would arrive at `/fr/fr/kundalini`.
 *
 * ⚠ The field is virtual, so a read must name it in `select` to get it —
 * `server/sahajcloud/selects.ts` and `server/content-index.ts` are where every
 * page read does. Omitting it there makes a link vanish rather than point
 * somewhere wrong.
 */
export function refPath(value: RelationValue | null | undefined): string | null {
  if (isPopulated(value) && typeof value.path === 'string' && value.path.length > 0) {
    return value.path
  }

  return null
}

/**
 * Route builders keyed by collection. A builder returns `null` when it cannot
 * produce a valid path (missing slug/id, or no public route for the collection).
 */
const ROUTE_BUILDERS: Record<
  RelationTo,
  (ref: { id: string | null; path: string | null }) => string | null
> = {
  pages: ({ path }) => (path ? `/${path}` : null),
  meditations: ({ id }) => (id ? `/meditations/${id}` : null),
  // Lectures route by id, mirroring meditations (route: pages/lectures/[id]/(full)/).
  lectures: ({ id }) => (id ? `/lectures/${id}` : null),
  // No public web route yet.
  albums: () => null,
  // App-only / embedded content with no standalone web route.
  'app-cards': () => null,
  // A form is rendered where it is embedded, never linked to.
  forms: () => null,
}

/**
 * Resolves a SahajCloud collection and document reference to a web path.
 *
 * @param relationTo - The collection slug (e.g. `pages`, `meditations`)
 * @param value - The relationship value (populated document or bare id)
 * @returns The web path, or `null` if the collection has no public route,
 *   or the reference cannot resolve to a valid link.
 */
export function documentHref(
  relationTo: string,
  value: RelationValue | null | undefined,
): string | null {
  const builder = ROUTE_BUILDERS[relationTo as RelationTo]

  if (!builder) {
    return null
  }

  return builder({ id: refId(value), path: refPath(value) })
}

/**
 * The collections whose documents have an embed route beside the full one.
 *
 * ⚠ `matchDocumentRoute(..., { embed: true })` is the inverse: a collection
 * listed here with no `embed/` route under `pages/` advertises a player that 404s.
 */
export const EMBEDDABLE_COLLECTIONS = ['meditations', 'lectures'] as const

export type EmbeddableCollection = (typeof EMBEDDABLE_COLLECTIONS)[number]

/**
 * The embed route for a document: the one owner of the `/embed` suffix, which
 * the paste-ready snippet, `og:video` and `/oembed` all read.
 */
export function documentEmbedHref(
  collection: EmbeddableCollection,
  value: RelationValue | null | undefined,
): string | null {
  const href = documentHref(collection, value)

  return href && `${href}/embed`
}

/**
 * Matches an incoming URL path against a collection's document route, and
 * returns the Vike route params (`{ id }`), or `false`. The matching
 * inverse of {@link documentHref} for the full and embed routes, so the path
 * shapes live in one tested place:
 *
 * - full:  `/meditations/:id`
 * - embed: `/meditations/:id/embed`
 *
 * ⚠ **The id is digits**: both routed collections key on a numeric id, which
 * leaves `/meditations/first-experience` to the page route. Still a single
 * segment, so the full matcher never swallows the embed route, and the embed
 * matcher requires the trailing `/embed`.
 *
 * ⚠ No locale prefix: Vike hands a route the path `+onBeforeRoute` left after
 * stripping a real one, so a prefix that still reaches here is not a locale.
 * Tolerating one would serve `/zz/meditations/105` as a second address of the page.
 */
export function matchDocumentRoute(
  collection: string,
  urlPathname: string,
  options: { embed?: boolean } = {},
): { routeParams: { id: string } } | false {
  const match = urlPathname.match(documentRoutePattern(collection, options.embed ?? false))

  return match ? { routeParams: { id: match[1] } } : false
}

// Vike calls every +route.ts on each request, so build each route regex once
// (keyed by `collection[/embed]`) rather than on every match attempt. The key
// space is the fixed set of document collections × {full, embed}.
const DOCUMENT_ROUTE_PATTERNS = new Map<string, RegExp>()

function documentRoutePattern(collection: string, embed: boolean): RegExp {
  const suffix = embed ? '/embed' : ''
  const key = `${collection}${suffix}`
  let pattern = DOCUMENT_ROUTE_PATTERNS.get(key)

  if (!pattern) {
    pattern = new RegExp(`^/${collection}/(\\d+)${suffix}/?$`)
    DOCUMENT_ROUTE_PATTERNS.set(key, pattern)
  }

  return pattern
}

/**
 * Most segments a page path may hold.
 *
 * SahajCloud composes a path from at most five ancestors plus the page's own
 * slug (`PAGE_ANCESTOR_LIMIT` in its `Pages/webPath.ts`) and answers `null`
 * past that, so a seventh segment names no page and need not cost a read.
 */
const MAX_PAGE_PATH_SEGMENTS = 6

/**
 * Vike sorts a negative `precedence` below every other match, so this one value
 * puts the page route — which matches any depth, `/map/nl/amsterdam` and
 * `/meditations/105` included — under the route function that owns a URL. Every
 * other route in the app wins by declaring nothing.
 *
 * ⚠ **The failure is silent.** With nothing declared, two matching route
 * functions resolve in an order no file here states, and the loser renders the
 * winner's "page not found" with a 200 (#62).
 */
const PAGE_ROUTE_PRECEDENCE = -1

/**
 * Matches an incoming URL against the page route — any depth of slugs, keyed on
 * the terminal one.
 *
 * **The terminal segment alone identifies the page**, because `pages.slug` is
 * unique across the collection and is not localized. Everything before it is
 * ancestry, the part of an address that goes stale when an editor moves a page.
 *
 * ⚠ No locale prefix, and no guard against one: `+onBeforeRoute` strips a real
 * locale before the router runs, so a two-letter segment that survives it is an
 * ordinary slug. A matcher refusing one of its own would orphan every child of
 * a parent slugged `qi` or `om`.
 *
 * shortcut: a parent slugged with a code `lib/i18n/locales.ts` offers — `it`,
 * `fa`, `pl` — sends its children to that language. `/flow` under a section
 * slugged `it` redirects to `/it/flow`, which the strip reads as locale `it`,
 * and a second hop lands on `/it/it/flow` served in Italian. Refuse such a slug
 * upstream, or give the strip the published-locale set, if an editor wants one.
 *
 * `/` never reaches here — `+onBeforeRoute` gives it the `/index` spelling,
 * which matches as the slug `index`.
 */
export function matchPageRoute(
  urlPathname: string,
): { routeParams: { slug: string }; precedence: number } | false {
  const segments = urlPathname.split('/').filter(Boolean)

  if (segments.length === 0 || segments.length > MAX_PAGE_PATH_SEGMENTS) {
    return false
  }

  return {
    routeParams: { slug: segments[segments.length - 1] },
    precedence: PAGE_ROUTE_PRECEDENCE,
  }
}
