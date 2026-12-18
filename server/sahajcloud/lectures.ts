/**
 * Reads one lecture, resolved to the view model the player renders, and the locales its title is
 * written in.
 */

import { resolveLecture } from '@/lib/content/lecture-shape'
import { readStatus } from '@/lib/errors/error-type'
import { isLocale } from '@/lib/i18n/locales'
import { degrade, warnOnce, withRetry } from '@/server/error-utils'
import type { Lecture, Locale } from '@/types/sahajcloud'
import { getDocumentById } from './documents'
import { createPayloadClient } from './payload-client'
import type { LocalizedQueryOptions } from './query'
import { LECTURE_TITLE_SELECT } from './selects'

/**
 * Gets a lecture by ID.
 *
 * Returns the collection's own shape, which `resolveLecture` flattens at
 * render — on the server and, under live preview, again per streamed message.
 * A clip inherits its playback source (HLS URL, duration, base subtitles,
 * thumbnail fallback) from its parent `fullLecture`, populated at depth 2
 * (see LECTURE_POPULATE).
 *
 * @param options.id - The lecture document ID
 * @param options.locale - The locale to retrieve the lecture in
 * @param options.preview - If true, fetch draft data
 * @returns The lecture document, or null if not found
 */
export async function getLecture(
  options: LocalizedQueryOptions & {
    id: string
    preview?: boolean
    previewToken?: string
  },
): Promise<Lecture | null> {
  const lecture = await getDocumentById({ collection: 'lectures', ...options })

  if (!lecture) return null

  const resolved = resolveLecture(lecture)

  // A clip with no resolvable HLS source means its parent `fullLecture` returned unpopulated — a
  // bare id, so unpublished or trashed — or has not synced its Nirmala Vidya metadata. The
  // template degrades to an error state, and the gap is reported (server/AGENTS.md) so it stays
  // visible.
  if (!options.preview && resolved.type === 'clip' && !resolved.hlsUrl) {
    console.warn(
      `[getLecture] clip ${resolved.id} has no resolvable HLS source (unpopulated or unsynced parent lecture)`,
    )
    // The gap stands until an editor fixes the parent, and this runs per
    // render. The locale is the first render's in this isolate, not the only one.
    warnOnce(String(resolved.id), 'Lecture clip has an unresolved parent (no HLS source)', {
      source: 'getLecture',
      extra: { lectureId: resolved.id, locale: options.locale ?? null },
    })
  }

  return lecture
}

/**
 * The locales one lecture's `title` is written in, or `null` where that is not known.
 *
 * A lecture has no language of its own and no per-locale publish state, so this is the only thing
 * that says whether a reader's language has been translated: a read in an untranslated locale
 * answers the English title through Payload's fallback and looks translated. The `locale: 'all'`
 * map holds only what an editor wrote. It is a second, locale-agnostic read beside the content
 * read, for the reason `getPageLocaleStatus` is (./pages): it decorates the `<head>`, so one
 * attempt, and a failure answers `null` rather than a claim either way.
 */
export async function getLectureTitleLocales(options: { id: string }): Promise<Locale[] | null> {
  const read = async () => {
    const client = createPayloadClient()

    let found: { title?: unknown } | null

    try {
      found = (await client.findByID({
        collection: 'lectures',
        id: options.id,
        locale: 'all',
        depth: 0,
        select: LECTURE_TITLE_SELECT,
      })) as { title?: unknown } | null
    } catch (error) {
      // An id the collection does not hold is the content read's 404, not a failure of this one.
      if (readStatus(error) === 404) return null

      throw error
    }

    // The generated `Lecture.title` is the plain string a single-locale read returns; this is the
    // one read asking for the map, so the shape is checked here rather than trusted.
    const title = found?.title

    if (!title || typeof title !== 'object' || Array.isArray(title)) {
      return null
    }

    return Object.entries(title).flatMap(([locale, value]) =>
      isLocale(locale) && typeof value === 'string' && value.trim() !== '' ? [locale] : [],
    )
  }

  return degrade(() => withRetry(read, { maxAttempts: 1, reportFailure: false }), {
    source: 'getLectureTitleLocales',
    message: 'Lecture title locales read failed; publishing a self-referential canonical',
    subject: options.id,
    fallback: null,
    extra: { id: options.id },
  })
}
