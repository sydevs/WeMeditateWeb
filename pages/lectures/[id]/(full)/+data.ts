import type { PageContextServer } from 'vike/types'
import type { Locale, WebConfig } from '@/types/sahajcloud'
import { loadSiteContext } from '@/server/site-context'
import { loadLivePreview } from '@/server/live-preview'
import { getLectureTitleLocales } from '@/server/sahajcloud'
import { idSchema } from '@/server/validation'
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
  const [base, site, titleLocales] = await Promise.all([
    loadLecture(pageContext),
    loadSiteContext(pageContext),
    readTitleLocales(pageContext),
  ])

  // The title is the only language a lecture has, and the page repeats the English one until an
  // editor writes the reader's. A canonical must not name that copy as its own address.
  const canonicalLocale =
    titleLocales && !titleLocales.includes(base.locale) ? DEFAULT_LOCALE : undefined

  return {
    ...base,
    settings: site.settings,
    // The head publishes the flat view model, as the page renders it: a clip's
    // player source and poster live on its parent, not on the clip document.
    seo: lectureSeo({
      lecture: resolveLecture(base.lecture),
      route: seoRoute(pageContext, site.t),
      canonicalLocale,
    }),
  }
}

/**
 * The locales the lecture's title is written in, which decide only the canonical. English names
 * itself and a preview publishes none, so neither asks. This reads beside the lecture, not after
 * it, so an id `loadLecture` is about to refuse as malformed is skipped here.
 */
async function readTitleLocales(pageContext: PageContextServer): Promise<Locale[] | null> {
  const preview = await loadLivePreview(pageContext)
  const id = idSchema.safeParse(pageContext.routeParams.id)

  if (preview.active || pageContext.locale === DEFAULT_LOCALE || !id.success) {
    return null
  }

  return getLectureTitleLocales({ id: id.data })
}
