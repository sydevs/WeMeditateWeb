import type { PageContextServer } from 'vike/types'
import { render } from 'vike/abort'
import { getLecture } from '@/server/sahajcloud'
import { idSchema } from '@/server/validation'
import { loadLivePreview, previewArgs } from '@/server/live-preview'

/**
 * Validate the route id and fetch the lecture. Shared by the full
 * (/lectures/:id) and embed (/lectures/:id/embed) routes so the two stay in
 * lockstep. Throws a 404 for an invalid id or a missing lecture.
 *
 * It answers the record, not its `LectureData`: live preview lays unsaved raw fields over what it
 * is given, so the page converts it at render.
 */
export async function loadLecture(
  pageContext: PageContextServer,
  options: { fallbackLocale?: false } = {},
) {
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

  const lecture = await getLecture({
    id,
    locale,
    ...options,
    ...previewArgs(preview),
  })

  if (!lecture) {
    throw render(404, `Lecture with ID "${id}" not found.`)
  }

  return { lecture, locale }
}
