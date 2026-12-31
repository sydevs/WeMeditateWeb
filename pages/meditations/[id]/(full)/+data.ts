import type { PageContextServer } from 'vike/types'
import { redirect } from 'vike/abort'
import type { WebConfig } from '@/types/sahajcloud'
import { loadSiteContext } from '@/server/site-context'
import { loadLivePreview } from '@/server/live-preview'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
import { localeRedirectUrl } from '@/lib/urls/urls'
import { loadMeditation, type MeditationData } from '@/pages/meditations/[id]/_meditation'
import { meditationSeo, seoRoute } from '@/lib/seo/content-seo'
import type { SeoDocument } from '@/lib/seo/head'

export interface MeditationPageData extends MeditationData {
  settings: WebConfig
  /**
   * Everything the `<head>` publishes for this URL. The embed route builds
   * none: an iframe target is not a URL to point a crawler at.
   */
  seo: SeoDocument
}

/**
 * Fetch the meditation (shared with the embed route) plus the WebConfig
 * that LayoutChrome needs to render the nav, in parallel.
 *
 * This does not fetch related lectures here. The ranking endpoint is slow
 * (~5s+), so blocking SSR on it trips Vike's slow-hook warning. The full
 * route renders the related section client-side instead
 * (RelatedContentLoader, which the template draws under the player).
 */
export async function data(pageContext: PageContextServer): Promise<MeditationPageData> {
  // `loadMeditation` reads the document and its songs together, so a redirect, which needs only the
  // document, has paid for an edge-cached songs read it does not use. Splitting them would put the
  // songs behind the document for every reader to spare that rare one.
  const [base, site, preview] = await Promise.all([
    loadMeditation(pageContext),
    loadSiteContext(pageContext),
    loadLivePreview(pageContext),
  ])
  const route = seoRoute(pageContext, site.t)

  // A meditation is spoken in one language, so a request in any other locale goes to the address
  // in its own, or to English where the site does not offer that one. Not in the embed route, which
  // is framed on other sites, and not under a live-preview session, whose credential rides in the
  // query.
  const recorded = base.meditation.locale

  // ⚠ 302, not 301: `locale` is an editor's field and can change. Never a hop to the locale
  // already asked for, which an unoffered recording asked for in English would otherwise be.
  const target = site.settings.availableLocales.includes(recorded) ? recorded : DEFAULT_LOCALE

  if (!preview.active && target !== base.locale) {
    throw redirect(localeRedirectUrl(pageContext.urlParsed.href, target, route.path), 302)
  }

  return {
    ...base,
    settings: site.settings,
    seo: meditationSeo({ meditation: base.meditation, route }),
  }
}
