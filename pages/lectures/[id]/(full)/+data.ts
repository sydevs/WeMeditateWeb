import type { PageContextServer } from 'vike/types'
import { loadSiteContext } from '@/server/site-context'
import { redirectToLocale } from '@/server/locale-redirect'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
import { loadLecture } from '@/pages/lectures/[id]/_lecture'
import { lectureSeo, seoRoute } from '@/lib/seo/content-seo'
import { toLectureData } from '@/lib/content/records/lecture'

export type LecturePageData = Awaited<ReturnType<typeof data>>

/**
 * Fetch the lecture (shared with the embed route) plus the WebConfig that
 * LayoutChrome needs to render the nav, in parallel.
 *
 * This does not fetch related meditations here. The ranking endpoint is
 * slow (~12s), so blocking SSR on it trips Vike's slow-hook warning. The
 * full route renders the related section client-side instead
 * (RelatedContentLoader, which the template draws under the player).
 */
export async function data(pageContext: PageContextServer) {
  // `title` is the one localized field a lecture has (SahajCloud's Lectures.ts). Read with Payload's
  // fallback off, it comes back empty where nobody has translated the lecture.
  const [base, site] = await Promise.all([
    loadLecture(pageContext, { fallbackLocale: false }),
    loadSiteContext(pageContext),
  ])

  if (!base.lecture.title?.trim()) await redirectToLocale(pageContext, DEFAULT_LOCALE)

  return {
    ...base,
    settings: site.settings,
    // The embed route builds none: an iframe target is not a URL to point a crawler at.
    seo: lectureSeo({
      lecture: toLectureData(base.lecture),
      route: seoRoute(pageContext, site.t),
    }),
  }
}
