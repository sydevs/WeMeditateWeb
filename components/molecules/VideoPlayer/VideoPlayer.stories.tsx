import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import type { CSSProperties } from 'react'

import { VideoPlayer } from '@/components/molecules/VideoPlayer'

// A public demo stream and its assets, so the player loads and its captions menu has real
// per-locale .vtt files to switch between. They outlived the player they came with: fixtures, not
// a dependency.
const HLS_URL = 'https://files.vidstack.io/sprite-fight/hls/stream.m3u8'
const POSTER = 'https://files.vidstack.io/sprite-fight/poster.webp'

const SUBTITLES = [
  { content: 'Welcome to this short meditation.', startTimeMs: 0, endTimeMs: 4000 },
  { content: 'Settle in and soften your gaze.', startTimeMs: 4000, endTimeMs: 8000 },
  { content: 'Let the breath find its own rhythm.', startTimeMs: 8000, endTimeMs: 12000 },
]

const SUBTITLE_TRACKS = [
  { locale: 'en', url: 'https://files.vidstack.io/sprite-fight/subs/english.vtt' },
  { locale: 'es', url: 'https://files.vidstack.io/sprite-fight/subs/spanish.vtt' },
]

// Before playback the skin draws only its large play button. This is the one public property that
// reveals the controls a story is about, without playing the stream.
const CONTROLS_VISIBLE = { '--media-controls-before-start': 'visible' } as CSSProperties

const withControls: Decorator = (Story) => (
  <div style={CONTROLS_VISIBLE}>
    <Story />
  </div>
)

const meta = {
  component: VideoPlayer,
  // A 16:9 player needs more room than the panel gives to judge its controls.
  parameters: { layout: 'padded' },
  args: { hlsUrl: HLS_URL, poster: POSTER, title: 'Guided breathing practice' },
} satisfies Meta<typeof VideoPlayer>

export default meta

type Story = StoryObj<typeof meta>

/** A video on a page: its poster until the visitor presses play, then the stream. */
export const Default: Story = {}

/** A page's featured video with subtitles, which ride on the video as timed cues in one language. */
export const Subtitled: Story = {
  args: { subtitles: SUBTITLES },
  decorators: [withControls],
}

/**
 * A lecture on a Spanish page: it starts loading once it is on screen, and offers a subtitle file
 * per language, the page's own on by default.
 */
export const Lecture: Story = {
  args: {
    autoLoad: true,
    defaultSubtitleLang: 'es',
    locale: 'es',
    subtitleTracks: SUBTITLE_TRACKS,
  },
  decorators: [withControls],
}

/**
 * A clip of a longer lecture: the time and the scrubber run over the clip alone, from 0:00 to its
 * length, and playback stops at its end.
 */
export const Clip: Story = {
  args: { autoLoad: true, startTime: 5, stopTime: 15 },
  decorators: [withControls],
}
