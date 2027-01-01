/**
 * Pure normalization for the Meditation content type, the twin of
 * [lecture-shape.ts](lecture-shape.ts): every rule about what a meditation record *means* is
 * answered here, and the page, the template, the `<head>` and `/oembed` read the answer.
 *
 * It runs on the server and in the browser under live preview, so it stays free of server-only
 * dependencies. The "untitled" wording is not here: it is a translation, and only a caller holds
 * a `t`.
 *
 * ⚠ It reads `PUBLIC__SAHAJCLOUD_URL`, its one input that is not an argument. A frame's `url`
 * arrives relative to SahajCloud's own origin, and every surface must resolve it identically.
 */

import type { Meditation } from '@/types/payload/payload-types'
import { populatedImage, type PopulatedImage } from './blocks'
import { asFiniteNumber } from './payload-relationships'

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

/** Flat view model every meditation surface consumes. */
interface ResolvedMeditation {
  id: number
  /** `null` when SahajCloud holds no public title — never the internal `label`. */
  title: string | null
  /** The guided voice. `null` leaves the template with nothing to play. */
  audioUrl: string | null
  /** The poster, with its words and geometry, or `null` when unpublished or unset. */
  thumbnail: PopulatedImage | null
  /**
   * How long the recording plays, in seconds, or `null` when nothing says. A stored `0` is
   * nothing saying: SahajCloud writes it for a meditation whose length was never measured.
   */
  durationSeconds: number | null
  /**
   * The frames in timestamp order as stored. Falls back to the thumbnail as a single frame, so
   * the player always has something to draw.
   */
  frames: MeditationFrame[]
}

/** One frame as the `frames` json holds it, before any field is trusted. */
interface RawFrame {
  timestamp?: unknown
  url?: unknown
  downloadUrl?: unknown
  mimeType?: unknown
  duration?: unknown
}

/** A URL that already says where it points: it carries a scheme, or it is protocol-relative. */
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:|^\/\//i

/**
 * A frame URL made absolute against SahajCloud.
 *
 * An absolute URL is left alone; so is a relative one where the build names no SahajCloud, which
 * is the state a unit run and a misconfigured deploy share.
 */
function resolveMediaUrl(url: string, base: string | undefined): string {
  if (!base || ABSOLUTE_URL.test(url)) {
    return url
  }

  try {
    return new URL(url, base).toString()
  } catch {
    return url
  }
}

/** The public title SahajCloud holds, or `null` — never the internal `label`. */
export function meditationTitle(meditation: Meditation): string | null {
  return meditation.title || null
}

/**
 * The frames a meditation draws, from the untyped `frames` json.
 *
 * SahajCloud stores it as a json field, which a read answers as an array and live preview as the
 * string an editor's unsaved edit is serialized to. A frame with no `url` has nothing to draw and
 * is left out; malformed json leaves no frames at all, and {@link resolveMeditation} then falls
 * back to the thumbnail.
 */
export function parseMeditationFrames(value: unknown): MeditationFrame[] {
  let raw: unknown = value

  if (typeof value === 'string') {
    try {
      raw = JSON.parse(value)
    } catch {
      return []
    }
  }

  if (!Array.isArray(raw)) {
    return []
  }
  // Read once for the whole list rather than per frame.
  const base = import.meta.env.PUBLIC__SAHAJCLOUD_URL

  return raw.flatMap((entry: RawFrame) => {
    if (typeof entry?.url !== 'string' || entry.url.length === 0) {
      return []
    }
    const mimeType = typeof entry.mimeType === 'string' ? entry.mimeType : undefined
    // The query string carries a signature, so the extension is read off the path alone.
    const isHls = entry.url.split('?')[0].endsWith('.m3u8') || !!mimeType?.includes('mpegurl')
    const fallbackSrc = typeof entry.downloadUrl === 'string' ? entry.downloadUrl : undefined
    const duration = asFiniteNumber(entry.duration)

    return [
      {
        timestamp: asFiniteNumber(entry.timestamp) ?? 0,
        media: {
          type: mimeType?.startsWith('video/') || isHls ? ('video' as const) : ('image' as const),
          src: resolveMediaUrl(entry.url, base),
          ...(fallbackSrc && { fallbackSrc: resolveMediaUrl(fallbackSrc, base) }),
          ...(duration !== undefined && { duration }),
        },
      },
    ]
  })
}

/** Collapses a raw Meditation into a flat {@link ResolvedMeditation}. */
export function resolveMeditation(meditation: Meditation): ResolvedMeditation {
  const thumbnail = populatedImage(meditation.thumbnail)
  const frames = parseMeditationFrames(meditation.frames)
  const minutes = asFiniteNumber(meditation.durationMinutes) ?? 0
  const poster: MeditationFrame[] = thumbnail
    ? [{ timestamp: 0, media: { type: 'image', src: thumbnail.url } }]
    : []

  return {
    id: meditation.id,
    title: meditationTitle(meditation),
    audioUrl: meditation.url || null,
    thumbnail,
    durationSeconds: minutes > 0 ? minutes * 60 : null,
    frames: frames.length > 0 ? frames : poster,
  }
}
