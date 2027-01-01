import type { PageContextServer } from 'vike/types'
import { loadSiteContext } from '@/server/site-context'
import { getAtlasSeo } from '@/server/sahajcloud'
import { atlasSeo } from '@/lib/atlas/seo'
import { formatList, languageName } from '@/lib/i18n/locale-names'
import { MAP_PREFIX } from '@/lib/atlas/route'
import { localePath, localeUrl } from '@/lib/urls/urls'

export type MapPageData = Awaited<ReturnType<typeof data>>

/**
 * Resolve the atlas route to its SEO document, alongside the WebConfig the
 * site chrome needs.
 *
 * Deliberately not a 404 when the document does not resolve. An atlas
 * route that resolves to nothing is a normal state. Even a genuinely stale
 * region link should still land on a working atlas, not an error page,
 * because the widget can navigate the visitor somewhere useful from there.
 * This drops only the server-rendered content and the page-specific
 * metadata. That is the honest thing to drop: there is nothing to describe.
 */
export async function data(pageContext: PageContextServer) {
  const atlasRoute = pageContext.routeParams.atlasRoute ?? '/'
  const base = localePath(pageContext.locale, MAP_PREFIX)
  // The page's own address tells SahajCloud which page asks, and so which home view `/` names
  // there (sydevs/SahajAtlasWeb#667). Never the route under it.
  const origin = pageContext.urlParsed.origin
  const page = origin ? localeUrl(origin, pageContext.locale, MAP_PREFIX) : undefined

  const [atlas, site] = await Promise.all([
    getAtlasSeo({ route: atlasRoute, locale: pageContext.locale, page }),
    // Every locale, offered here or not: SahajCloud links a language no owning site has a page in
    // to this site's `/{locale}/map`.
    loadSiteContext(pageContext, { everyLocale: true }),
  ])

  const codes = atlas?.type === 'event' ? atlas.content.languages : []

  return {
    // The server-rendered half. Never a reason to fail the page: the widget is what most visitors
    // see, and it fetches its own data.
    atlas,
    // The languages a class is held in, named in the page's own; empty for any other document.
    // ⚠ Worded here and not in the component: a browser's `Intl` can name a language differently
    // from the server's (Safari has Armenian data, Workers has none), which fails hydration.
    languages: formatList(
      codes.map((code) => languageName(code, pageContext.locale)),
      pageContext.locale,
    ),
    // Null with `atlas`: a guessed canonical is worse than none.
    seo: atlas ? atlasSeo(atlas) : null,
    settings: site.settings,
    // The page the atlas lives on in this locale, which the widget routes under (`base`).
    base,
  }
}
