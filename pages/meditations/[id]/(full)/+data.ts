import type { PageContextServer } from 'vike/types'
import type { WebConfig } from '@/types/sahajcloud'
import { loadSiteContext } from '@/server/site-context'
import { redirectToLocale } from '@/server/locale-redirect'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
import { loadMeditation, type LoadedMeditation } from '@/pages/meditations/[id]/_meditation'
import { meditationSeo, seoRoute } from '@/lib/seo/content-seo'
import type { SeoDocument } from '@/lib/seo/head'

export interface MeditationPageData extends LoadedMeditation {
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
  const [base, site] = await Promise.all([
    loadMeditation(pageContext),
    loadSiteContext(pageContext),
  ])

  // A meditation is spoken in one language, so a request in any other goes to the recording's, or to
  // English where the site does not offer it. Not in the embed route, which is framed on other
  // sites.
  const recorded = base.meditation.locale

  await redirectToLocale(
    pageContext,
    site.settings.availableLocales.includes(recorded) ? recorded : DEFAULT_LOCALE,
  )

  return {
    ...base,
    settings: site.settings,
    seo: meditationSeo({ meditation: base.meditation, route: seoRoute(pageContext, site.t) }),
  }
}
