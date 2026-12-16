import { matchPageRoute } from '@/lib/urls/document-routes'

/**
 * Every CMS page, at the nested address SahajCloud composes —
 * `/subtle-system/kundalini` as much as `/about`.
 *
 * A route function, not a filesystem route, because the depth is variable: a
 * page sits under up to five ancestors, and Vike's filesystem router matches a
 * fixed shape. `matchPageRoute` owns the ceilings, the terminal-segment rule
 * and the precedence that keeps this matcher under every other route in the
 * app.
 */
export default (pageContext: { urlPathname: string }) => matchPageRoute(pageContext.urlPathname)
