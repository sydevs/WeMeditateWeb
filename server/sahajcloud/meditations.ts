/** Reads a meditation's background music. */

import { degrade, withRetry } from '@/server/error-utils'
import { sahajCloudFetchOptional } from './fetch'
import type { MeditationSong } from '@/types/sahajcloud'
import type { LocalizedQueryOptions } from './query'

/**
 * Gets the background-music tracks eligible for a meditation, from the custom nested route
 * `GET /api/meditations/:id/songs`. The endpoint does the songTag and `includeForMeditations`
 * selection on the server and answers a fixed projection: it takes no `select` and ignores
 * `populate`, `depth` and `limit`, honouring only `locale`.
 *
 * It returns songs in a random order on every request, and callers pick a track on the client, so
 * a list held at the edge is fine. An empty list covers a meditation with no eligible songs, an
 * unknown id, and any failure that survives retries, so the player renders voice-only.
 *
 * @param options.id - The meditation document ID
 * @param options.locale - The locale to retrieve songs in
 * @returns Playable music tracks (`{ id, title, url }`, url guaranteed non-empty)
 */
export async function getMeditationSongs(
  options: LocalizedQueryOptions & {
    id: string
  },
): Promise<MeditationSong[]> {
  const read = async () => {
    // A 404 — an unknown meditation ID, or no songs route — means no music,
    // and arrives as `null`. Every other non-OK throws, so the retry runs.
    const body = await sahajCloudFetchOptional<{
      docs?: Array<{ id: number; title?: string | null; url?: string | null }>
    }>(
      `/api/meditations/${encodeURIComponent(options.id)}/songs` +
        `?locale=${encodeURIComponent(options.locale)}`,
      `getMeditationSongs(${options.id})`,
    )
    const docs = Array.isArray(body?.docs) ? body.docs : []

    // Keep only playable tracks. The player needs a real URL. The
    // endpoint omits duration, artwork, and credit, so title and url are
    // all this function returns.
    return docs
      .filter((doc) => typeof doc.url === 'string' && doc.url.length > 0)
      .map((doc) => ({ id: doc.id, title: doc.title ?? '', url: doc.url as string }))
  }

  // Background music is supplementary: a failure, even after the retries,
  // renders the meditation voice-only.
  return degrade(() => withRetry(read, { reportFailure: false }), {
    source: 'getMeditationSongs',
    message: 'getMeditationSongs failed; rendering meditation voice-only',
    key: options.id,
    fallback: [],
    extra: { meditationId: options.id, locale: options.locale },
  })
}
