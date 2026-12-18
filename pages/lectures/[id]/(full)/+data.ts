import type { PageContextServer } from 'vike/types'
import type { WebConfig } from '@/types/sahajcloud'
import { loadSiteContext } from '@/server/site-context'
import { loadLivePreview } from '@/server/live-preview'
import { getLectureTitleLocales } from '@/server/sahajcloud'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
import { loadLecture, type LectureData } from '@/pages/lectures/[id]/_lecture'
import { lectureSeo, seoRoute } from '@/lib/seo/content-seo'
import { resolveLecture } from '@/lib/content/lecture-shape'
import type { SeoDocument } from '@/lib/seo/head'

export interface LecturePageData extends LectureData {
  settings: WebConfig
  /**
   * Everything the `<head>` publishes for this URL. The embed route builds
   * none: an iframe target is not a URL to point a crawler at.
   */
  seo: SeoDocument
}

/**
 * Fetch the lecture (shared with the embed route) plus the WebConfig that
 * LayoutChrome needs to render the nav, in parallel.
 *
 * This does not fetch related meditations here. The ranking endpoint is
 * slow (~12s), so blocking SSR on it trips Vike's slow-hook warning. The
 * full route renders the related section client-side instead
 * (RelatedContentLoader, through the template's showRelated flag).
 */
export async function data(pageContext: PageContextServer): Promise<LecturePageData> {
  const [base, site, preview] = await Promise.all([
    loadLecture(pageContext),
    loadSiteContext(pageContext),
    loadLivePreview(pageContext),
  ])

  // Whether the title is written in this locale decides only the canonical, and English names
  // itself. A preview publishes none, so it asks nothing.
  const titleLocales =
    preview.active || base.locale === DEFAULT_LOCALE
      ? null
      : await getLectureTitleLocales({ id: base.id })

  return {
    ...base,
    settings: site.settings,
    // The head publishes the flat view model, as the page renders it: a clip's
    // player source and poster live on its parent, not on the clip document.
    seo: lectureSeo({
      lecture: resolveLecture(base.lecture),
      route: seoRoute(pageContext, site.t),
      titleLocales,
    }),
  }
}
