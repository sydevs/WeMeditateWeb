import { MAP_PREFIX } from '@/lib/atlas/route'

/**
 * First path segments a route function elsewhere owns. ⚠ This matcher is greedy — it matches any
 * single segment — so before the exclusion `/map` resolved to the Pages renderer and rendered
 * "page not found" silently: `pages/map/+route.ts` is a route function too, and Vike's router
 * sees both candidates. Derived from `MAP_PREFIX`, so it cannot point at an old prefix.
 */
const RESERVED_SEGMENTS: ReadonlySet<string> = new Set([MAP_PREFIX.replace(/^\//, '')])

/**
 * Route matcher for pages in default locale (English).
 * Matches: /about, /contact, etc.
 * Does not match: / (homepage), /cs/*, /de/*, /map, etc.
 */
export default function route(pageContext: { urlPathname: string }) {
  const { urlPathname } = pageContext

  // Do not match the homepage
  if (urlPathname === '/') {
    return false
  }

  // Do not match locale-prefixed routes (handled by [locale]/[slug]).
  // A compound code carries an upper-case region (`/pt-BR/`, `/en-AU/`).
  if (urlPathname.match(/^\/[a-z]{2}(-[A-Z]{2})?\//)) {
    return false
  }

  // Match single-level paths like /about, /contact
  const match = urlPathname.match(/^\/([^/]+)\/?$/)

  if (match && !RESERVED_SEGMENTS.has(match[1])) {
    return {
      routeParams: {
        slug: match[1],
      },
    }
  }

  return false
}
