import {
  PlayIcon,
  PauseIcon,
  BackwardIcon,
  ForwardIcon,
  SpeakerWaveIcon,
  SpeakerXMarkIcon,
} from '@heroicons/react/24/outline'
import { Button } from '@/components/atoms'
import type { PlaylistAudioPlayerState, PlaylistAudioPlayerControls } from '@/lib/media/audio'
import { useT } from '@/hooks/useT'
import { formatDuration } from '@/lib/media/duration'

export type { Track } from '@/lib/media/audio'

export interface AudioPlayerProps {
  /** Player state, from `usePlaylistAudioPlayer` */
  state: PlaylistAudioPlayerState

  /** Player controls, from `usePlaylistAudioPlayer` */
  controls: PlaylistAudioPlayerControls
}

/**
 * The transport controls for a playlist: a progress bar, previous, play or
 * pause, next, and the volume.
 *
 * It renders what `usePlaylistAudioPlayer` holds and calls back into it. The
 * owning component calls that hook, so the playing track has one owner that
 * the player, a playlist and album art all read (#249).
 */
export function AudioPlayer({ state, controls: playerControls }: AudioPlayerProps) {
  const t = useT()

  return (
    <div className="w-full">
      {/* Progress Bar */}
      <div className="mb-3">
        <input
          aria-label={t('media.a11y.progress')}
          className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-teal-600"
          max={state.duration || 0}
          min="0"
          type="range"
          value={state.currentTime}
          onChange={(e) => playerControls.seek(parseFloat(e.target.value))}
        />
        <div className="flex justify-between text-xs font-number text-gray-700 mt-1">
          <span>{formatDuration(state.currentTime)}</span>
          <span>{formatDuration(state.duration)}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        {/* Playback Controls */}
        <div className="flex items-center gap-2">
          <Button
            isIconOnly
            aria-label={t('media.a11y.previous_track')}
            radius="full"
            variant="ghost"
            onClick={playerControls.previous}
          >
            <BackwardIcon aria-hidden className="size-5" />
          </Button>

          <Button
            isIconOnly
            aria-label={state.isPlaying ? t('media.a11y.pause') : t('media.a11y.play')}
            color="primary"
            radius="full"
            onClick={playerControls.togglePlayPause}
          >
            {state.isPlaying ? (
              <PauseIcon aria-hidden className="size-5" />
            ) : (
              <PlayIcon aria-hidden className="size-5" />
            )}
          </Button>

          <Button
            isIconOnly
            aria-label={t('media.a11y.next_track')}
            radius="full"
            variant="ghost"
            onClick={playerControls.next}
          >
            <ForwardIcon aria-hidden className="size-5" />
          </Button>
        </div>

        {/* Volume Control */}
        <div className="flex items-center gap-2">
          <Button
            isIconOnly
            aria-label={state.isMuted ? t('media.a11y.unmute') : t('media.a11y.mute')}
            radius="full"
            variant="ghost"
            onClick={playerControls.toggleMute}
          >
            {state.isMuted ? (
              <SpeakerXMarkIcon aria-hidden className="size-5" />
            ) : (
              <SpeakerWaveIcon aria-hidden className="size-5" />
            )}
          </Button>
          <input
            aria-label={t('media.a11y.volume')}
            className="w-20 h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-teal-600"
            max="1"
            min="0"
            step="0.01"
            type="range"
            value={state.isMuted ? 0 : state.volume}
            // Howler's volume never clears its mute, and the slider reads 0
            // while muted, so without the unmute a drag snaps straight back.
            onChange={(e) => {
              playerControls.setVolume(parseFloat(e.target.value))
              playerControls.unmute()
            }}
          />
        </div>
      </div>
    </div>
  )
}
