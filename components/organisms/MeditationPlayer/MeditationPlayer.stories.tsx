import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, userEvent, within } from 'storybook/test'

import { MeditationPlayer } from '@/components/organisms/MeditationPlayer'
import { BROKEN_AUDIO_URL, OVERLAY_STORY, sampleTracks } from '@/components/storybook'
import { enT } from '@/lib/i18n/i18n'

// What a meditation's page hands the player: the voice, the pictures that follow it, and the
// songs `GET /api/meditations/:id/songs` returns.
const voice = {
  url: sampleTracks[0].url,
  title: 'Delving Deeper',
  credit: '',
  creditURL: '',
  thumbnailURL: '',
  duration: 485,
}

// One picture every two minutes, so a seek changes the frame.
const frames = [0, 120, 240, 360].map((timestamp, index) => ({
  timestamp,
  media: {
    type: 'image' as const,
    src: `https://picsum.photos/seed/meditation-pose${index + 1}/800/800`,
  },
}))

const songs = sampleTracks.slice(1, 4).map(({ title, url }, index) => ({
  id: index + 1,
  title,
  url,
}))

// What a visitor does: press the speaker. The panel it opens portals to the body.
const openAudioSettings = async (canvasElement: HTMLElement) => {
  const name = enT('meditation.general.audio_settings')

  await userEvent.click(await within(canvasElement).findByRole('button', { name }))

  return within(await within(canvasElement.ownerDocument.body).findByRole('dialog', { name }))
}

const meta = {
  component: MeditationPlayer,
  args: { track: voice, frames, musicTracks: songs },
  parameters: { layout: 'padded' },
} satisfies Meta<typeof MeditationPlayer>

export default meta

type Story = StoryObj<typeof meta>

/**
 * A meditation's own page: the guided voice, pictures that follow it, and music mixed under it.
 * The ring around the picture is the progress, and dragging it seeks.
 */
export const Default: Story = {}

/**
 * The embed route, in an iframe on someone else's page: the player ends in a line that sends the
 * viewer on to wemeditate.com.
 */
export const Embedded: Story = { args: { upsell: 'web' } }

/**
 * The speaker opens a panel with a slider for the voice, one for the music, and a button that
 * changes the song.
 */
export const AudioSettings: Story = {
  parameters: { ...OVERLAY_STORY },
  play: async ({ canvasElement }) => {
    const settings = await openAudioSettings(canvasElement)

    await expect(
      settings.getByRole('slider', { name: enT('meditation.a11y.voice_volume') }),
    ).toBeVisible()
    await expect(
      settings.getByRole('slider', { name: enT('meditation.a11y.music_volume') }),
    ).toBeVisible()
    await expect(
      settings.getByRole('button', { name: enT('meditation.general.change_music') }),
    ).toBeVisible()
  },
}

/** No songs for the meditation, or its read failed: the panel holds the voice slider alone. */
export const VoiceOnly: Story = {
  args: { musicTracks: [] },
  parameters: { ...OVERLAY_STORY },
  play: async ({ canvasElement }) => {
    const settings = await openAudioSettings(canvasElement)

    await expect(
      settings.getByRole('slider', { name: enT('meditation.a11y.voice_volume') }),
    ).toBeVisible()
    await expect(
      settings.queryByRole('slider', { name: enT('meditation.a11y.music_volume') }),
    ).not.toBeInTheDocument()
  },
}

/** A meditation with no pictures or videos yet: the frame holds the brand's colours. */
export const NoFrames: Story = { args: { frames: [] } }

/**
 * The guided voice did not load, or its connection dropped: the player says so, and Try Again or
 * the play button loads it again, from where it had got to.
 */
export const PlaybackFailed: Story = { args: { track: { ...voice, url: BROKEN_AUDIO_URL } } }

/**
 * A phone-width column: the label and the founder come first, then the circle, then the audio
 * controls. The player follows its own box, so a narrow frame is all it takes.
 */
export const Narrow: Story = { parameters: { frame: 'panel' } }
