import type { PageContextServer } from 'vike/types'
import { redirect, render } from 'vike/abort'
import type { Lecture, Locale } from '@/types/sahajcloud'
import { getLecture } from '@/server/sahajcloud'
import { idSchema } from '@/server/validation'
import { loadLivePreview, previewArgs } from '@/server/live-preview'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
import { localeRedirectUrl, normalizeContentPath } from '@/lib/urls/urls'

export interface LectureData {
  /**
   * The collection's own shape, as both sibling preview routes carry theirs. `resolveLecture`
   * flattens it at render, which is where a streamed message has to be flattened too: `mergeData`
   * lays unsaved fields over the document, so a view model here would take raw fields on top of
   * itself.
   */
  lecture: Lecture
  locale: Locale
  id: string
}

/**
 * Validate the route id and fetch the lecture. Shared by the full
 * (/lectures/:id) and embed (/lectures/:id/embed) routes so the two stay in
 * lockstep. Throws a 404 for an invalid id or a missing lecture.
 *
 * `redirectUntranslated` is the full route's rule, the pages' own: a lecture whose title nobody
 * wrote in the requested locale answers 302 to its English address. The read itself says so, with
 * Payload's fallback off for that locale, so it costs no second request. The embed route is framed
 * on other sites and keeps the English fallback. Not in a live-preview session, whose credential
 * rides in the query, and not for English, where it would loop.
 */
export async function loadLecture(
  pageContext: PageContextServer,
  options: { redirectUntranslated?: boolean } = {},
): Promise<LectureData> {
  const { locale, routeParams } = pageContext

  let id: string

  try {
    id = idSchema.parse(routeParams.id)
  } catch (error) {
    throw render(404, error instanceof Error ? error.message : 'Invalid ID')
  }

  // Lectures carry no drafts, so this unlocks nothing — but the preview
  // header keeps the read out of the edge cache, which is what lets an
  // editor see a save they just made.
  const preview = await loadLivePreview(pageContext)

  const mayRedirect = options.redirectUntranslated === true && !preview.active && locale !== DEFAULT_LOCALE

  const lecture = await getLecture({
    id,
    locale,
    ...(mayRedirect ? { fallbackLocale: 'none' as const } : {}),
    ...previewArgs(preview),
  })

  if (!lecture) {
    throw render(404, `Lecture with ID "${id}" not found.`)
  }

  // `title` is the one localized field a lecture has (SahajCloud's Lectures.ts), so an empty one
  // with the fallback off is the signal that nobody has translated it. ⚠ 302, never 301:
  // publishing the translation must change where the address lands.
  if (mayRedirect && !hasTitle(lecture)) {
    const target = localeRedirectUrl(
      pageContext.urlParsed.href,
      DEFAULT_LOCALE,
      normalizeContentPath(pageContext.urlPathname),
    )

    throw redirect(target, 302)
  }

  return { lecture, locale, id }
}

function hasTitle(lecture: Lecture): boolean {
  return typeof lecture.title === 'string' && lecture.title.trim() !== ''
}
