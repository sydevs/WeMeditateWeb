import { useState, useEffect, useEffectEvent, useRef } from 'react'
import { useAudioPlayer as useAudioPlayerLib } from 'react-use-audio-player'

export interface UseAudioPlayerOptions {
  /** Audio URL to load (optional - can load later via controls.load) */
  url?: string
  /** Callback when playback starts */
  onPlay?: () => void
  /** Callback when playback pauses */
  onPause?: () => void
  /** Callback when track ends */
  onEnd?: () => void
  /** Callback fired every 100ms during playback (also on play/pause/seek) */
  onPlaybackTimeUpdate?: (currentTime: number) => void
  /** Auto-play when track loads (only used with url option) */
  autoplay?: boolean
}

export interface AudioPlayerState {
  isPlaying: boolean
  isPaused: boolean
  isLoading: boolean
  isReady: boolean
  currentTime: number
  duration: number
  volume: number
  isMuted: boolean
  /** Error message from audio loading/playback, if any */
  error: string | null
}

export interface AudioPlayerControls {
  play: () => void
  pause: () => void
  togglePlayPause: () => void
  seek: (time: number) => void
  setVolume: (volume: number) => void
  toggleMute: () => void
  /** Unmute the audio (idempotent — a no-op when already unmuted). */
  unmute: () => void
  /**
   * Load a new audio URL with options.
   * Use this for dynamic loading (for example, playlists), instead of the url option.
   */
  load: (url: string, options?: { autoplay?: boolean; onEnd?: () => void }) => void
}

/**
 * react-use-audio-player's hook of the same name, shadowed to add 100ms time polling while
 * playing, play, pause, end and time callbacks, and loading from either the `url` option or
 * `controls.load`.
 */
export function useAudioPlayer({
  url,
  onPlay,
  onPause,
  onEnd,
  onPlaybackTimeUpdate,
  autoplay = false,
}: UseAudioPlayerOptions = {}): [AudioPlayerState, AudioPlayerControls] {
  // Library hook for audio control
  const player = useAudioPlayerLib()

  // Local state for current time (updated through polling)
  const [currentTime, setCurrentTime] = useState(0)
  const soundIdRef = useRef<number | null>(null)

  // An Effect Event reads the newest props, and the 100ms interval below is
  // registered once per play/pause. A plain function there would hold the
  // `player` of the render that started the interval.
  const updateTime = useEffectEvent(() => {
    const howl = player.player
    const time =
      howl && soundIdRef.current !== null
        ? (howl.seek(soundIdRef.current) as number)
        : player.getPosition()

    setCurrentTime(time)
    onPlaybackTimeUpdate?.(time)
  })

  // Howler fires these long after the render that registered them. An Effect
  // Event cannot carry them: React allows one to be called only from an Effect,
  // and `load` below is part of the returned controls.
  const latestRef = useRef({ onPlay, onPause, onEnd })

  useEffect(() => {
    latestRef.current = { onPlay, onPause, onEnd }
  }, [onPlay, onPause, onEnd])

  const handleOnPlay = (soundId?: number) => {
    if (typeof soundId === 'number') {
      soundIdRef.current = soundId
    }
    latestRef.current.onPlay?.()
  }

  const handleOnPause = () => {
    latestRef.current.onPause?.()
  }

  const handleOnEnd = () => {
    soundIdRef.current = null
    latestRef.current.onEnd?.()
  }

  // Load track with the url option, when provided
  // Note: This only reloads when url changes.
  useEffect(() => {
    if (url) {
      soundIdRef.current = null
      player.load(url, {
        autoplay,
        html5: true,
        onplay: handleOnPlay as () => void,
        onpause: handleOnPause,
        onend: handleOnEnd,
      })
    }
    // eslint-disable-next-line @eslint-react/exhaustive-deps -- `player` is a fresh object every render, and listing it would reload the track on each one
  }, [url, autoplay])

  // Poll for current time (100ms interval when playing)
  useEffect(() => {
    if (player.isPlaying) {
      updateTime()
      const interval = setInterval(updateTime, 100)

      return () => clearInterval(interval)
    }
  }, [player.isPlaying])

  // Update time when paused (fire callback on pause)
  useEffect(() => {
    if (player.isPaused) {
      updateTime()
    }
  }, [player.isPaused])

  // Seek handler with callback
  const seek = (time: number) => {
    const howl = player.player

    if (howl && soundIdRef.current !== null) {
      howl.seek(time, soundIdRef.current)
    } else {
      player.seek(time)
    }
    setCurrentTime(time)
    onPlaybackTimeUpdate?.(time)
  }

  // Play/pause handlers that track a single sound id to avoid overlapping audio instances
  const play = () => {
    const howl = player.player

    if (!howl) {
      player.play()

      return
    }

    if (soundIdRef.current !== null) {
      if (!howl.playing(soundIdRef.current)) {
        howl.play(soundIdRef.current)
      }

      return
    }

    soundIdRef.current = howl.play()
  }

  const pause = () => {
    const howl = player.player

    if (howl) {
      howl.pause()

      return
    }

    player.pause()
  }

  const togglePlayPause = () => {
    if (player.isPlaying) {
      pause()

      return
    }

    play()
  }

  // Dynamic load function for playlists and manual loading
  const load = (loadUrl: string, options?: { autoplay?: boolean; onEnd?: () => void }) => {
    soundIdRef.current = null
    player.load(loadUrl, {
      autoplay: options?.autoplay ?? false,
      html5: true,
      onplay: handleOnPlay as () => void,
      onpause: handleOnPause,
      // A caller's `onEnd` replaces the hook's, rather than running beside it:
      // the playlist advances its own track and the hook's would fight it.
      onend: () => {
        soundIdRef.current = null
        options?.onEnd?.()
      },
    })
  }

  const state: AudioPlayerState = {
    isPlaying: player.isPlaying,
    isPaused: player.isPaused,
    isLoading: player.isLoading,
    isReady: player.isReady,
    currentTime,
    duration: player.duration,
    volume: player.volume,
    isMuted: player.isMuted,
    error: player.error ?? null,
  }

  const controls: AudioPlayerControls = {
    play,
    pause,
    togglePlayPause,
    seek,
    setVolume: player.setVolume,
    toggleMute: player.toggleMute,
    unmute: player.unmute,
    load,
  }

  return [state, controls]
}
