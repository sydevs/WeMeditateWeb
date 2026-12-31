import { useState, useEffect, useEffectEvent, useRef } from 'react'
import { useAudioPlayer as useAudioPlayerLib } from 'react-use-audio-player'

export interface UseAudioPlayerOptions {
  /** Audio URL to load (optional - can load later via controls.load) */
  url?: string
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
  /** The audio could not be fetched or decoded, before it started or part-way through */
  failed: boolean
}

export interface AudioPlayerControls {
  /** Start or resume. After a failure it loads the audio again and carries on from where it was. */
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
 * What the library reports for audio it cannot fetch or decode. Its other `error` is a browser
 * refusing to autoplay, which a second press mends without a reload, so that one is no failure.
 */
const LOAD_ERROR = 'Failed to load audio source'

/**
 * react-use-audio-player's hook of the same name, shadowed to add 100ms time polling while
 * playing, end and time callbacks, and loading from either the `url` option or
 * `controls.load`.
 */
export function useAudioPlayer({
  url,
  onPlaybackTimeUpdate,
  autoplay = false,
}: UseAudioPlayerOptions = {}): [AudioPlayerState, AudioPlayerControls] {
  // Library hook for audio control
  const player = useAudioPlayerLib()

  // Local state for current time (updated through polling)
  const [currentTime, setCurrentTime] = useState(0)
  const soundIdRef = useRef<number | null>(null)
  const lastLoadRef = useRef<{ url: string; onEnd?: () => void } | null>(null)
  // Where playback had got to, for a reload after a failure to pick up from.
  const positionRef = useRef(0)
  const resumeAtRef = useRef(0)
  const failed = player.error === LOAD_ERROR
  // Howler goes on calling a sound playing after its stream has died.
  const isPlaying = player.isPlaying && !failed

  // An Effect Event reads the newest props, and the 100ms interval below is
  // registered once per play/pause. A plain function there would hold the
  // `player` of the render that started the interval.
  const updateTime = useEffectEvent(() => {
    const howl = player.player

    // A reload after a failure starts from zero. Howler drops a seek made before its own play
    // event, which is what sets the sound id, so the jump waits for that.
    if (resumeAtRef.current > 0) {
      if (!howl || soundIdRef.current === null) return
      howl.seek(resumeAtRef.current, soundIdRef.current)
      resumeAtRef.current = 0
    }

    const time =
      howl && soundIdRef.current !== null
        ? (howl.seek(soundIdRef.current) as number)
        : player.getPosition()

    positionRef.current = time
    setCurrentTime(time)
    onPlaybackTimeUpdate?.(time)
  })

  const handleOnPlay = (soundId?: number) => {
    if (typeof soundId === 'number') {
      soundIdRef.current = soundId
    }
  }

  const startLoad = (
    loadUrl: string,
    {
      autoplay: startNow = false,
      onEnd,
      ...volume
    }: {
      autoplay?: boolean
      onEnd?: () => void
      initialVolume?: number
      initialMute?: boolean
    } = {},
  ) => {
    soundIdRef.current = null
    lastLoadRef.current = { url: loadUrl, onEnd }
    player.load(loadUrl, {
      ...volume,
      autoplay: startNow,
      html5: true,
      onplay: handleOnPlay as () => void,
      onend: () => {
        soundIdRef.current = null
        onEnd?.()
      },
    })
  }

  // Load track with the url option, when provided
  // Note: This only reloads when url changes.
  useEffect(() => {
    if (url) {
      load(url, { autoplay })
    }
    // eslint-disable-next-line @eslint-react/exhaustive-deps -- `load` is a fresh function every render, and listing it would reload the track on each one
  }, [url, autoplay])

  // Poll for current time (100ms interval when playing)
  useEffect(() => {
    if (isPlaying) {
      updateTime()
      const interval = setInterval(updateTime, 100)

      return () => clearInterval(interval)
    }
  }, [isPlaying])

  // Update time when paused (fire callback on pause)
  useEffect(() => {
    if (player.isPaused) {
      updateTime()
    }
  }, [player.isPaused])

  // Seek handler with callback
  const seek = (time: number) => {
    const howl = player.player

    // Howler replays a dead stream to seek it, so a failed one only notes where to resume.
    if (!failed) {
      if (howl && soundIdRef.current !== null) {
        howl.seek(time, soundIdRef.current)
      } else {
        player.seek(time)
      }
    }
    if (resumeAtRef.current > 0) resumeAtRef.current = time
    positionRef.current = time
    setCurrentTime(time)
    onPlaybackTimeUpdate?.(time)
  }

  // Play/pause handlers that track a single sound id to avoid overlapping audio instances
  const play = () => {
    if (failed && lastLoadRef.current) {
      const { url: failedUrl, onEnd } = lastLoadRef.current

      resumeAtRef.current = positionRef.current
      // The reload is a new sound, which would start unmuted at full volume.
      startLoad(failedUrl, {
        autoplay: true,
        onEnd,
        initialVolume: player.volume,
        initialMute: player.isMuted,
      })

      return
    }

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
    if (isPlaying) {
      pause()

      return
    }

    play()
  }

  // Dynamic load function for playlists and manual loading
  const load = (loadUrl: string, options?: { autoplay?: boolean; onEnd?: () => void }) => {
    positionRef.current = 0
    resumeAtRef.current = 0
    startLoad(loadUrl, options)
  }

  const state: AudioPlayerState = {
    isPlaying,
    isPaused: player.isPaused,
    isLoading: player.isLoading && !failed,
    isReady: player.isReady,
    currentTime,
    duration: player.duration,
    volume: player.volume,
    isMuted: player.isMuted,
    failed,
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
