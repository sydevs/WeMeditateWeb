/**
 * Renders a lecture. Both lecture routes render it, and /lectures/:id renders it under the preview
 * panel too, so an editor sees the page.
 *
 * It consumes a normalized `LectureData` (lib/content/lecture-data.ts), so it never branches
 * on full or clip: a clip already carries its inherited HLS source and its
 * `[startTime, stopTime]` playback window.
 */

import type { Locale } from '@/types/sahajcloud'
import type { LectureData } from '@/lib/content/records/lecture'
import { Alert } from '@/components/atoms'
import { EmbedButton, VideoPlayer } from '@/components/molecules'
import { RelatedContentLoader } from '@/components/organisms'
import { useT } from '@/hooks/useT'
import type { TFunction } from '@/lib/i18n/i18n'
import { lecturePlaybackSeconds } from '@/lib/content/records/lecture'
import { documentEmbedHref } from '@/lib/urls/document-routes'

export interface LecturePlayerProps {
  /** Normalized lecture view model (full or clip). */
  lecture: LectureData
  /** Current locale. Selects the default subtitle track, and the player controls' language. */
  locale?: Locale
  /** `sizes` for the server-rendered poster, where no layout bounds the player. */
  posterSizes?: string
  className?: string
}

/**
 * The bare lecture video player. It maps a `LectureData` to the shared
 * VideoPlayer (HLS, clip window, per-locale subtitles, poster), and it
 * degrades to a short message when no HLS source resolves. The embed route
 * (`/lectures/:id/embed`) renders it standalone, and LectureTemplate wraps
 * it with a title and duration, so the player wiring stays identical in both.
 */
export function LecturePlayer({ lecture, locale, posterSizes, className }: LecturePlayerProps) {
  const t = useT()

  if (!lecture.hlsUrl) {
    return <Alert description={t('lecture.general.missing_video')} status="failure" />
  }

  return (
    <VideoPlayer
      autoLoad
      className={className}
      defaultSubtitleLang={locale}
      hlsUrl={lecture.hlsUrl}
      locale={locale}
      poster={lecture.thumbnailUrl ?? undefined}
      posterSizes={posterSizes}
      startTime={lecture.startTime ?? undefined}
      stopTime={lecture.stopTime ?? undefined}
      subtitleTracks={lecture.subtitles}
      title={lecture.title ?? undefined}
    />
  )
}

export interface LectureTemplateProps {
  /** Normalized lecture view model (full or clip). */
  lecture: LectureData
  /** Current locale. Selects the default subtitle track, and the player controls' language. */
  locale?: Locale
}

/**
 * Format a length in seconds as a duration label, for example "40 sec" or
 * "20 min". Both keys are plural families, so a locale that inflects the
 * unit gets the right form. A plain function, not a component, so the
 * accessor is passed in.
 */
function formatLength(seconds: number, t: TFunction): string {
  const total = Math.max(0, Math.round(seconds))

  return total < 60
    ? t('media.general.duration_seconds', { count: total })
    : t('media.general.duration_minutes', { count: Math.floor(total / 60) })
}

export function LectureTemplate({ lecture, locale }: LectureTemplateProps) {
  const t = useT()
  const displaySeconds = lecturePlaybackSeconds(lecture) ?? 0

  // A lecture with no resolvable HLS source cannot render a player. This
  // can happen for a clip whose parent metadata has not synced yet.
  // Degrade gracefully.
  if (!lecture.hlsUrl) {
    return (
      <Alert
        description={t('lecture.general.missing_video')}
        headingLevel={2}
        status="failure"
        title={t('errors.general.heading')}
      />
    )
  }

  return (
    <article className="max-w-4xl mx-auto">
      {lecture.title ? <h1>{lecture.title}</h1> : null}

      <LecturePlayer className="mb-4" lecture={lecture} locale={locale} />

      {displaySeconds > 0 ? <p>{formatLength(displaySeconds, t)}</p> : null}

      <EmbedButton
        embedPath={documentEmbedHref('lectures', lecture.id) ?? ''}
        locale={locale}
        title={lecture.title ?? undefined}
      />

      {/* Related meditations (a SahajCloud cross-type mirror), loaded
          client-side, so the slow ranking endpoint never blocks SSR. The
          bare embed route uses LecturePlayer, not this template. */}
      <RelatedContentLoader anchorId={lecture.id} kind="related-meditations" />
    </article>
  )
}
