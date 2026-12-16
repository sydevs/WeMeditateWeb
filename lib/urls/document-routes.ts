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
 * SahajCloud composes it in `buildPagePath` and answers `null` for a page with
 * no slug yet or an ancestor chain it cannot resolve, and `''` for the home
 * page, which is served at the site root rather than at an address of its own.
 * Both come back here as `null`: neither is a path to link to.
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
  // The nested address SahajCloud composes, never the bare slug: a page two
  // segments deep that is linked at `/kundalini` is linked at a redirect, and
  // every such link costs a hop the site can spell away.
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
 * ⚠ **The id is digits**, which is what leaves `/meditations/first-experience`
 * to the page route. Both routed collections key on a numeric id, and the
 * matcher used to take any single segment — so a page nested under a section
 * slugged `meditations` claimed this route and 404'd inside it. A single
 * segment is still what keeps the full matcher off the embed route, and the
 * embed matcher requires the trailing `/embed`.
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
 * SahajCloud composes a path from at most `PAGE_ANCESTOR_LIMIT` ancestors plus
 * the page's own slug, and answers `null` for a deeper chain — so a seventh
 * segment names no page it could serve. The ceiling is what lets such a URL
 * fall through to the error page instead of spending a SahajCloud read to
 * learn the same thing.
 */
const MAX_PAGE_PATH_SEGMENTS = 6

/** Longest page path this matcher will parse, for the same reason. */
const MAX_PAGE_PATH_LENGTH = 512

/**
 * Where the page route sits when another route function claims the same URL.
 *
 * Vike orders matches in `resolvePrecedence`: a route function with a positive
 * `precedence` first, then filesystem routes, then static route strings, then a
 * route function with none, and a negative `precedence` last. So one negative
 * value here puts the page route under every other route in the app, which is
 * the whole declaration — `/map/nl/amsterdam` and `/meditations/105` are
 * matched by their own route functions **and** by this one, because a page
 * path is any depth.
 *
 * ⚠ **The failure is silent.** With nothing declared, two matching route
 * functions resolve in an order no file here states, and the loser renders the
 * winner's "page not found" with a 200. That is #62's trap, which a
 * `RESERVED_SEGMENTS` list used to paper over one segment at a time.
 */
const PAGE_ROUTE_PRECEDENCE = -1

/**
 * Matches an incoming URL against the page route — any depth of slugs, keyed
 * on the terminal one.
 *
 * ```
 * /about                    → about
 * /subtle-system/kundalini  → kundalini
 * ```
 *
 * **The terminal segment alone identifies the page**, because `pages.slug` is
 * unique across the collection and is not localized. Everything before it is
 * ancestry: the part of the address that goes stale when an editor moves a page
 * in the tree. `pages/[slug]/+data.ts` compares the requested path with the
 * page's own and redirects where they differ, so an old link resolves instead
 * of 404ing.
 *
 * ⚠ No locale prefix, and no guard against one: `+onBeforeRoute` strips a real
 * locale before the router runs, and a two-letter segment that survives it is
 * an ordinary slug. A matcher refusing one of its own would orphan every child
 * of a parent slugged `qi` or `om`.
 *
 * shortcut: a parent slugged with a code `lib/i18n/locales.ts` offers — `it`,
 * `fa`, `pl` — is stripped as a locale upstream of here and cannot be served.
 * Give the strip the published-locale set if an editor ever needs one.
 *
 * `/` never reaches here — `+onBeforeRoute` gives it the `/index` spelling,
 * which matches as the slug `index`.
 */
export function matchPageRoute(
  urlPathname: string,
): { routeParams: { slug: string }; precedence: number } | false {
  if (urlPathname.length > MAX_PAGE_PATH_LENGTH) {
    return false
  }

  const segments = urlPathname.split('/').filter(Boolean)

  if (segments.length === 0 || segments.length > MAX_PAGE_PATH_SEGMENTS) {
    return false
  }

  return {
    routeParams: { slug: segments[segments.length - 1] },
    precedence: PAGE_ROUTE_PRECEDENCE,
  }
}
