import type { PageContextServer } from 'vike/types'
import { redirect } from 'vike/abort'
import type { WebConfig } from '@/types/sahajcloud'
import { loadSiteContext } from '@/server/site-context'
import { loadLivePreview } from '@/server/live-preview'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
import { localeRedirectUrl } from '@/lib/urls/urls'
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
  // A lecture nobody has translated goes to its English address, as a page does. Not in a
  // live-preview session, whose credential rides in the query, and not for English, where the hop
  // would loop. The rest read it with Payload's fallback off, so an unwritten `title` comes back
  // empty, in the one read there already is.
  const preview = await loadLivePreview(pageContext)
  const mayFallBackToEnglish = !preview.active && pageContext.locale !== DEFAULT_LOCALE

  const [base, site] = await Promise.all([
    loadLecture(pageContext, mayFallBackToEnglish ? { fallbackLocale: 'none' } : {}),
    loadSiteContext(pageContext),
  ])
  const route = seoRoute(pageContext, site.t)

  // `title` is the one localized field a lecture has (SahajCloud's Lectures.ts).
  // ⚠ 302, never 301: publishing the translation must change where the address lands.
  if (mayFallBackToEnglish && !base.lecture.title?.trim()) {
    throw redirect(localeRedirectUrl(pageContext.urlParsed.href, DEFAULT_LOCALE, route.path), 302)
  }

  return {
    ...base,
    settings: site.settings,
    // The head publishes the flat view model, as the page renders it: a clip's
    // player source and poster live on its parent, not on the clip document.
    seo: lectureSeo({ lecture: resolveLecture(base.lecture), route }),
  }
}
