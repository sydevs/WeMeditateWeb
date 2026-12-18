import type { PageContextServer } from 'vike/types'
import { redirect } from 'vike/abort'
import type { WebConfig } from '@/types/sahajcloud'
import { loadSiteContext } from '@/server/site-context'
import { loadLivePreview } from '@/server/live-preview'
import { localeRedirectUrl } from '@/server/locale-redirect'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
import { normalizeContentPath } from '@/lib/urls/urls'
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
 * (RelatedContentLoader, through the template's showRelated flag).
 */
export async function data(pageContext: PageContextServer): Promise<MeditationPageData> {
  const [base, site, preview] = await Promise.all([
    loadMeditation(pageContext),
    loadSiteContext(pageContext),
    loadLivePreview(pageContext),
  ])

  // A meditation is spoken in one language, so the address in its own language is the one that
  // answers, and any other locale's goes there; one the site does not offer goes to English.
  // 302, not 301: `locale` is an editor's field and can change.
  //
  // Not under a live-preview session, whose credential rides in the query, and not in the embed
  // route, which is framed on other sites and so is left exactly as it is.
  const recorded = base.meditation.locale

  if (!preview.active && recorded !== base.locale) {
    const target = site.settings.availableLocales.includes(recorded) ? recorded : DEFAULT_LOCALE

    // ⚠ Never a hop to the locale already asked for: an unoffered recording asked for in English
    // would otherwise redirect `/meditations/1` to itself.
    if (target !== base.locale) {
      throw redirect(
        localeRedirectUrl(pageContext, target, normalizeContentPath(pageContext.urlPathname)),
        302,
      )
    }
  }

  return {
    ...base,
    settings: site.settings,
    seo: meditationSeo({ meditation: base.meditation, route: seoRoute(pageContext, site.t) }),
  }
}
