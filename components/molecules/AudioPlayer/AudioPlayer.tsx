import { Play, Pause, Rewind, FastForward, Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/atoms'
import type { PlaylistAudioPlayerState, PlaylistAudioPlayerControls } from '@/lib/media/audio'
import { useT } from '@/hooks/useT'
import { formatDuration } from '@/lib/media/duration'
import { PlaybackError } from '@/components/molecules/PlaybackError'

export interface AudioPlayerProps {
  /** What the transport shows, as `usePlaylistAudioPlayer` holds it. */
  state: PlaylistAudioPlayerState

  /** What the transport calls when a control is pressed, as `usePlaylistAudioPlayer` returns it. */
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
      {state.failed && <PlaybackError className="mb-4" onRetry={playerControls.play} />}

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
            iconOnly
            icon={Rewind}
            radius="full"
            variant="ghost"
            onClick={playerControls.previous}
          >
            {t('media.general.previous_track')}
          </Button>

          <Button
            iconOnly
            color="primary"
            icon={state.isPlaying ? Pause : Play}
            radius="full"
            onClick={playerControls.togglePlayPause}
          >
            {state.isPlaying ? t('media.general.pause') : t('media.general.play')}
          </Button>

          <Button
            iconOnly
            icon={FastForward}
            radius="full"
            variant="ghost"
            onClick={playerControls.next}
          >
            {t('media.general.next_track')}
          </Button>
        </div>

        {/* Volume Control */}
        <div className="flex items-center gap-2">
          <Button
            iconOnly
            icon={state.isMuted ? VolumeX : Volume2}
            radius="full"
            variant="ghost"
            onClick={playerControls.toggleMute}
          >
            {state.isMuted ? t('media.general.unmute') : t('media.general.mute')}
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
