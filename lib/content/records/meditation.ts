/**
 * What a Meditation record means, the twin of
 * [lecture.ts](lecture.ts): every rule about what a meditation record *means* is
 * answered here, and the page, the player, the `<head>` and `/oembed` read the answer.
 *
 * It runs on the server and in the browser under live preview, so it stays free of server-only
 * dependencies. The "untitled" wording is not here: it is a translation, and only a caller holds
 * a `t`.
 *
 * ⚠ It reads `PUBLIC__SAHAJCLOUD_URL`, its one input that is not an argument. A frame's `url`
 * arrives relative to SahajCloud's own origin, and every surface must resolve it identically.
 */

import type { Frame, Meditation, MeditationFrames } from '@/types/payload/payload-types'
import type { Relation } from '@/lib/content/payload-relationships'
import { populatedImage, type ImageFields, type PopulatedImage } from './image'

/** One picture or video in the player's round frame, shown from its timestamp onward. */
export interface MeditationFrame {
  /** Seconds into the meditation at which this frame takes over. */
  timestamp: number
  media: {
    type: 'image' | 'video'
    src: string
    /** An MP4 for a browser that cannot play the HLS `src`. */
    fallbackSrc?: string
    /** The clip's own length, where SahajCloud recorded one. */
    duration?: number
  }
}

/** One meditation as the page, the player, the `<head>` and `/oembed` read it. */
export interface MeditationData {
  id: number
  /** `null` when SahajCloud holds no public title — never the internal `label`. */
  title: string | null
  /** The guided voice. `null` leaves the template with nothing to play. */
  audioUrl: string | null
  /** The poster, with its words and geometry, or `null` when unpublished or unset. */
  thumbnail: PopulatedImage | null
  /** How long the recording plays, in seconds, or `null` where SahajCloud has not measured it. */
  durationSeconds: number | null
  /** The frames in timestamp order, or the thumbnail as the only one where there are none. */
  frames: MeditationFrame[]
}

/**
 * A keyframe as a read answers it: SahajCloud spreads the whole `Frame` document over the stored id
 * and timestamp, which the generated `MeditationFrames` leaves untyped. Derived from `Frame`, so a
 * field renamed upstream is a compile error here.
 *
 * Partial, because SahajCloud answers the bare id and timestamp where it could not read the frame.
 */
type Keyframe = Pick<MeditationFrames[number], 'timestamp'> &
  Partial<Pick<Frame, 'url' | 'mp4Url' | 'mimeType' | 'duration'>>

/**
 * A frame URL made absolute against SahajCloud, which answers a relative one where no CDN serves
 * its files. A URL that cannot be resolved is left as it is.
 */
function resolveMediaUrl(url: string): string {
  try {
    // `||`, not `??`: an unset `PUBLIC__` value compiles to the empty string.
    return new URL(url, import.meta.env.PUBLIC__SAHAJCLOUD_URL || undefined).toString()
  } catch {
    return url
  }
}

/**
 * The frames a meditation draws. One with no `url` has nothing to draw and is left out.
 *
 * SahajCloud has already dropped a malformed keyframe and sorted the rest, on a page read and a
 * live-preview one alike.
 */
function playerFrames(keyframes: Keyframe[]): MeditationFrame[] {
  return keyframes.flatMap(({ timestamp, url, mp4Url, mimeType, duration }) => {
    if (!url) {
      return []
    }
    // The query string carries a signature, so the extension is read off the path alone.
    const isVideo = mimeType?.startsWith('video/') || url.split('?')[0].endsWith('.m3u8')

    return [
      {
        timestamp,
        media: {
          type: isVideo ? ('video' as const) : ('image' as const),
          src: resolveMediaUrl(url),
          ...(mp4Url && { fallbackSrc: resolveMediaUrl(mp4Url) }),
          ...(duration && { duration }),
        },
      },
    ]
  })
}

/** The fields {@link toMeditationData} reads, which `MEDITATION_SELECT` must name. */
export type MeditationFields = Pick<Meditation, 'id' | 'title' | 'url' | 'duration' | 'frames'> & {
  thumbnail?: Relation<ImageFields>
}

/** The {@link MeditationData} of a Meditation record. */
export function toMeditationData(meditation: MeditationFields): MeditationData {
  const thumbnail = populatedImage(meditation.thumbnail)
  const frames = playerFrames((meditation.frames ?? []) as Keyframe[])
  const poster: MeditationFrame[] = thumbnail
    ? [{ timestamp: 0, media: { type: 'image', src: thumbnail.url } }]
    : []

  return {
    id: meditation.id,
    title: meditation.title || null,
    audioUrl: meditation.url || null,
    thumbnail,
    durationSeconds: meditation.duration || null,
    frames: frames.length > 0 ? frames : poster,
  }
}
