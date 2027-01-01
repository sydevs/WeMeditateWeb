/**
 * Draws a resolved meditation, for the full page and the embed alike: the player, or an alert where
 * there is no audio to play.
 */

import type { MeditationSong } from '@/lib/content/responses'
import { Alert } from '@/components/atoms'
import {
  MeditationPlayer,
  type MeditationPlayerProps,
  RelatedContentLoader,
} from '@/components/organisms'
import { EmbedButton } from '@/components/molecules'
import type { ResolvedMeditation } from '@/lib/content/meditation-shape'
import { useT } from '@/hooks/useT'

export interface MeditationTemplateProps {
  /** The meditation, resolved by its caller as a lecture is. */
  meditation: ResolvedMeditation
  /**
   * Background-music tracks for this meditation (from the `/songs` endpoint),
   * layered under the guided voice inside the player. Empty/omitted ⇒ voice-only.
   * @default []
   */
  musicTracks?: MeditationSong[]
  /**
   * How to display time in the player: 'countdown' shows remaining time, 'elapsed' shows current position
   * @default 'countdown'
   */
  timeDisplay?: 'countdown' | 'elapsed'
  /**
   * External seek command. When provided, the player will seek to the specified timestamp.
   * Uses { timestamp, id } format so each command is unique, allowing repeated seeks to the same position.
   */
  seekTo?: { timestamp: number; id: number }
  /**
   * Which upsell line the player closes with, or nothing when omitted. The
   * copy sends an embedded player's viewer to the full site or to the app, so
   * only the embed route sets it — on a page of our own the destination is the
   * page the reader is already on.
   */
  upsell?: MeditationPlayerProps['upsell']
  /**
   * The bare player an iframe shows on someone else's page: no Embed button, which would offer
   * embed-in-embed, and no related lectures under it.
   */
  embedded?: boolean
  /**
   * Optional callback fired every 100ms during playback with current time in seconds
   * Also fired on play, pause, and seek events
   */
  onPlaybackTimeUpdate?: (currentTime: number) => void
}

export function MeditationTemplate({
  meditation,
  musicTracks = [],
  onPlaybackTimeUpdate,
  timeDisplay,
  seekTo,
  embedded = false,
  upsell,
}: MeditationTemplateProps) {
  const t = useT()

  if (!meditation.audioUrl) {
    return (
      <Alert
        description={t('meditation.general.missing_audio')}
        headingLevel={2}
        status="failure"
        title={t('errors.general.heading')}
      />
    )
  }

  return (
    <>
      <div className="max-w-6xl mx-auto h-full">
        {embedded ? null : (
          <div className="mb-2 flex justify-end">
            {/* No locale prop: EmbedButton self-resolves it from page context (like Link). */}
            <EmbedButton
              embedPath={`/meditations/${meditation.id}/embed`}
              title={meditation.title ?? undefined}
            />
          </div>
        )}

        {/* Meditation Player */}
        <MeditationPlayer
          frames={meditation.frames}
          musicTracks={musicTracks}
          seekTo={seekTo}
          timeDisplay={timeDisplay}
          track={{
            url: meditation.audioUrl,
            title: meditation.title ?? t('meditation.general.untitled'),
            credit: '',
            creditURL: '',
            thumbnailURL: meditation.thumbnail?.url ?? '',
            duration: meditation.durationSeconds ?? 0,
          }}
          upsell={upsell}
          onPlaybackTimeUpdate={onPlaybackTimeUpdate}
        />
      </div>

      {/* Related lectures (SahajCloud cross-type mirror), loaded client-side so
          the slow ranking endpoint never blocks SSR. */}
      {embedded ? null : <RelatedContentLoader anchorId={meditation.id} kind="related-lectures" />}
    </>
  )
}
