/**
 * Pure, framework-agnostic normalization for the Lecture content type. A Lecture is either a
 * `full` lecture carrying its own `metadata`, or a `clip` with `metadata = null` that must read
 * its playback source from the parent through `fullLecture`.
 *
 * `resolveLecture` collapses both into one `ResolvedLecture`, so the template and player never
 * branch on full versus clip. It runs on the server and on the client under live preview, so it
 * must stay free of server-only dependencies.
 *
 * Mirrors the SahajCloud reference `SahajCloud/src/lib/lectures/lectureShape.ts`.
 */

import type { Lecture } from '@/types/payload/payload-types'
import { isPopulated, populatedImageUrl } from './payload-relationships'

/** A resolved subtitle track: a locale code and an external WebVTT URL. */
export interface LectureSubtitleTrack {
  locale: string
  url: string
}

/**
 * The JSON `metadata` populated from the Nirmala Vidya API. Stored untyped on
 * SahajCloud (`metadata` is a generic json field), so it is parsed defensively.
 */
export interface LectureMetadata {
  title?: string
  thumbnailUrl?: string
  hlsUrl?: string
  /** Total source duration, in seconds. */
  duration?: number
  /** Maps a locale code to a WebVTT URL. */
  subtitles?: Record<string, string>
  lastSyncedAt?: string
}

/**
 * Flat view model the Lecture template and player consume. Derived from a full
 * lecture's own metadata, or a clip's parent metadata, plus the clip's overrides.
 */
export interface ResolvedLecture {
  id: number
  type: 'full' | 'clip'
  title: string | null
  hlsUrl: string | null
  thumbnailUrl: string | null
  /** Total source duration in seconds (the whole lecture, not the clip window). */
  duration: number | null
  /** Clip playback-window start, in seconds (null for full lectures). */
  startTime: number | null
  /** Clip playback-window stop, in seconds (null for full lectures). */
  stopTime: number | null
  /** Merged subtitle tracks: parent API tracks overridden by clip tracks. */
  subtitles: LectureSubtitleTrack[]
}

/** True for a non-empty string, the shape every URL or text field must have. */
function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

function asString(value: unknown): string | undefined {
  return isNonEmptyString(value) ? value : undefined
}

function asFiniteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/** Reads the untyped SahajCloud `metadata` json defensively into a `LectureMetadata`. */
export function parseLectureMetadata(value: unknown): LectureMetadata | null {
  if (!isPopulated<Record<string, unknown>>(value) || Array.isArray(value)) {
    return null
  }

  const subtitles: Record<string, string> = {}
  const rawSubtitles = value.subtitles

  if (isPopulated<Record<string, unknown>>(rawSubtitles) && !Array.isArray(rawSubtitles)) {
    for (const [locale, url] of Object.entries(rawSubtitles)) {
      const vttUrl = asString(url)

      if (vttUrl) {
        subtitles[locale] = vttUrl
      }
    }
  }

  return {
    title: asString(value.title),
    thumbnailUrl: asString(value.thumbnailUrl),
    hlsUrl: asString(value.hlsUrl),
    duration: asFiniteNumber(value.duration),
    subtitles,
    lastSyncedAt: asString(value.lastSyncedAt),
  }
}

/**
 * Merges subtitle sources. Starts from the parent's API subtitle map,
 * then applies per-locale clip overrides: a clip track replaces the
 * parent track for that locale, or adds a new one. Drops empty URLs. The
 * result is locale-sorted for deterministic output. Mirrors the SahajCloud
 * reference `mergeSubtitles`.
 */
export function mergeSubtitles(
  parentSubtitles: Record<string, string> | undefined,
  clipOverrides: Lecture['subtitles'],
): LectureSubtitleTrack[] {
  const byLocale = new Map<string, string>()

  for (const [locale, url] of Object.entries(parentSubtitles ?? {})) {
    if (isNonEmptyString(url)) {
      byLocale.set(locale, url)
    }
  }

  for (const override of clipOverrides ?? []) {
    if (override && isNonEmptyString(override.url)) {
      byLocale.set(override.locale, override.url)
    }
  }

  return [...byLocale.entries()]
    .map(([locale, url]) => ({ locale, url }))
    .sort((a, b) => a.locale.localeCompare(b.locale))
}

/**
 * Collapses a raw Lecture into a flat `ResolvedLecture`. For a clip the playback source comes from
 * the populated `fullLecture` parent, and the clip contributes its window, its thumbnail override
 * and its subtitle overrides. An unpopulated `fullLecture` — a bare id, at an insufficient
 * live-preview depth — leaves `hlsUrl` null, and the template degrades to a "no video" state.
 */
export function resolveLecture(lecture: Lecture): ResolvedLecture {
  const isClip = lecture.type === 'clip'
  const parent = isClip && isPopulated<Lecture>(lecture.fullLecture) ? lecture.fullLecture : null

  // Source metadata: the parent's for a clip, the lecture's own for a full lecture.
  const sourceMeta = parseLectureMetadata(isClip ? parent?.metadata : lecture.metadata)

  // Thumbnail: the lecture's own Image override wins, else the API thumbnail.
  const thumbnailUrl = populatedImageUrl(lecture.thumbnail) ?? sourceMeta?.thumbnailUrl ?? null

  return {
    id: lecture.id,
    type: lecture.type,
    title: lecture.title ?? sourceMeta?.title ?? null,
    hlsUrl: sourceMeta?.hlsUrl ?? null,
    thumbnailUrl,
    duration: sourceMeta?.duration ?? null,
    startTime: typeof lecture.startTime === 'number' ? lecture.startTime : null,
    stopTime: typeof lecture.stopTime === 'number' ? lecture.stopTime : null,
    subtitles: mergeSubtitles(sourceMeta?.subtitles, lecture.subtitles),
  }
}

/**
 * How long this lecture plays for, in seconds, or null when nothing says.
 *
 * A clip plays its own window; a full lecture plays its whole source. Both
 * the duration badge the template draws and the `VideoObject` duration the
 * head publishes answer the same question, so they ask it once.
 */
export function lecturePlaybackSeconds(lecture: ResolvedLecture): number | null {
  const { startTime, stopTime } = lecture

  if (startTime != null && stopTime != null && stopTime > startTime) {
    return stopTime - startTime
  }

  return lecture.duration
}
