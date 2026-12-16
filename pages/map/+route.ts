import { matchMapRoute } from '@/lib/atlas/route'

/**
 * `/map`, `/map/:region-path`, and `/map/:region-path/:eventId` — every atlas route,
 * server-rendered.
 *
 * A route function rather than a filesystem route, because the depth is variable: zero segments
 * for the atlas root, up to country, region, city and venue plus an event id. Vike's filesystem
 * router matches a fixed number of segments. Matching everything under the prefix is also what
 * `routing=path` asks of the host — the widget navigates with the History API, but a reload, a
 * bookmark or a shared link reaches this route, and that URL must return this page.
 */
export default (pageContext: { urlPathname: string }) => matchMapRoute(pageContext.urlPathname)
