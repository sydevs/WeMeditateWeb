/**
 * What a Lecture record means, for every surface that shows one. A Lecture is either a
 * `full` lecture carrying its own `metadata`, or a `clip` with `metadata = null` that must read
 * its playback source from the parent through `fullLecture`.
 *
 * `toLectureData` turns both into one `LectureData`, so the template and player never
 * branch on full versus clip. It runs on the server and on the client under live preview, so it
 * must stay free of server-only dependencies.
 *
 * Mirrors the SahajCloud reference `SahajCloud/src/lib/lectures/lectureShape.ts`.
 */

import type { Lecture, LectureMetadata } from '@/types/payload/payload-types'
import { isPopulated, type Relation } from '@/lib/content/payload-relationships'
import { populatedImageUrl, type ImageFields } from './image'

/** A subtitle track: a locale code and an external WebVTT URL. */
export interface LectureSubtitleTrack {
  locale: string
  url: string
}

/**
 * One lecture as its template, player and head read it: a full lecture's own metadata, or a clip's
 * parent metadata with the clip's overrides.
 */
export interface LectureData {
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

/**
 * Merges subtitle sources. Starts from the parent's API subtitle map,
 * then applies per-locale clip overrides: a clip track replaces the
 * parent track for that locale, or adds a new one. Drops empty URLs. The
 * result is locale-sorted for deterministic output. Mirrors the SahajCloud
 * reference `mergeSubtitles`.
 */
export function mergeSubtitles(
  parentSubtitles: LectureMetadata['subtitles'],
  clipOverrides: Lecture['subtitles'],
): LectureSubtitleTrack[] {
  const byLocale = new Map<string, string>()

  for (const [locale, url] of Object.entries(parentSubtitles ?? {})) {
    if (url) {
      byLocale.set(locale, url)
    }
  }

  for (const override of clipOverrides ?? []) {
    // Live preview streams a row the editor has not filled in yet.
    if (override.url) {
      byLocale.set(override.locale, override.url)
    }
  }

  return [...byLocale.entries()]
    .map(([locale, url]) => ({ locale, url }))
    .sort((a, b) => a.locale.localeCompare(b.locale))
}

/** The fields {@link toLectureData} reads, which `LECTURE_SELECT` must name. */
export type LectureFields = Pick<
  Lecture,
  'id' | 'type' | 'title' | 'startTime' | 'stopTime' | 'subtitles' | 'metadata'
> & {
  thumbnail?: Relation<Pick<ImageFields, 'url'>>
  /** A clip's parent, which holds its playback source. */
  fullLecture?: Relation<Pick<Lecture, 'metadata'>>
}

/**
 * The {@link LectureData} of a Lecture record. For a clip the playback source comes from
 * the populated `fullLecture` parent, and the clip contributes its window, its thumbnail override
 * and its subtitle overrides. An unpopulated `fullLecture` — a bare id, at an insufficient
 * live-preview depth — leaves `hlsUrl` null, and the template degrades to a "no video" state.
 */
export function toLectureData(lecture: LectureFields): LectureData {
  const isClip = lecture.type === 'clip'
  const parent = isClip && isPopulated(lecture.fullLecture) ? lecture.fullLecture : null

  // Source metadata: the parent's for a clip, the lecture's own for a full lecture.
  const sourceMeta = isClip ? parent?.metadata : lecture.metadata

  // Thumbnail: the lecture's own Image override wins, else the API thumbnail.
  const thumbnailUrl = (populatedImageUrl(lecture.thumbnail) ?? sourceMeta?.thumbnailUrl) || null

  return {
    id: lecture.id,
    type: lecture.type,
    title: lecture.title ?? (sourceMeta?.title || null),
    hlsUrl: sourceMeta?.hlsUrl || null,
    thumbnailUrl,
    duration: sourceMeta?.duration ?? null,
    startTime: lecture.startTime ?? null,
    stopTime: lecture.stopTime ?? null,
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
export function lecturePlaybackSeconds(lecture: LectureData): number | null {
  const { startTime, stopTime } = lecture

  if (startTime != null && stopTime != null && stopTime > startTime) {
    return stopTime - startTime
  }

  return lecture.duration
}
