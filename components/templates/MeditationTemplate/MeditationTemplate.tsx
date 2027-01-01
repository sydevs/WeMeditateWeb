/**
 * Renders meditation content, for a meditation page and a preview page alike. It wraps the
 * MeditationPlayer organism, and what a meditation record *means* — its title, poster, length and
 * frames — is `resolveMeditation`'s answer, not this component's
 * ([lib/content/meditation-shape.ts](../../../lib/content/meditation-shape.ts)).
 */

import type { Meditation } from '@/types/sahajcloud'
import type { MeditationSong } from '@/lib/content/responses'
import { Alert } from '@/components/atoms'
import {
  MeditationPlayer,
  type MeditationPlayerProps,
  RelatedContentLoader,
} from '@/components/organisms'
import { EmbedButton } from '@/components/molecules'
import { resolveMeditation } from '@/lib/content/meditation-shape'
import { useT } from '@/hooks/useT'

export interface MeditationTemplateProps {
  /** Meditation data from SahajCloud (PayloadCMS) */
  meditation: Meditation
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
  const resolved = resolveMeditation(meditation)

  if (!resolved.audioUrl) {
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
              embedPath={`/meditations/${resolved.id}/embed`}
              title={resolved.title ?? undefined}
            />
          </div>
        )}

        {/* Meditation Player */}
        <MeditationPlayer
          frames={resolved.frames}
          musicTracks={musicTracks}
          seekTo={seekTo}
          timeDisplay={timeDisplay}
          track={{
            url: resolved.audioUrl,
            title: resolved.title ?? t('meditation.general.untitled'),
            credit: '',
            creditURL: '',
            thumbnailURL: resolved.thumbnail?.url ?? '',
            duration: resolved.durationSeconds ?? 0,
          }}
          upsell={upsell}
          onPlaybackTimeUpdate={onPlaybackTimeUpdate}
        />
      </div>

      {/* Related lectures (SahajCloud cross-type mirror), loaded client-side so
          the slow ranking endpoint never blocks SSR. */}
      {embedded ? null : <RelatedContentLoader anchorId={resolved.id} kind="related-lectures" />}
    </>
  )
}
