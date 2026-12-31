import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import { MusicLibrary } from '@/components/organisms/MusicLibrary'
import { BROKEN_AUDIO_URL, sampleFilters, sampleTracks } from '@/components/storybook'

// The songs the Wind filter keeps, read from the data so the script follows the sample songs.
const wind = sampleTracks.filter(({ tags }) => tags?.some(({ id }) => id === 'wind'))

const meta = {
  component: MusicLibrary,
  args: { tracks: sampleTracks, filters: sampleFilters },
  parameters: { layout: 'padded' },
} satisfies Meta<typeof MusicLibrary>

export default meta

type Story = StoryObj<typeof meta>

/**
 * The page of songs a content-index block draws: the playing song's art and controls beside the
 * list, which a filter narrows. It stacks below the `md` breakpoint.
 */
export const Default: Story = {}

/**
 * The current song did not load. Try Again loads it again, and picking another song from the list
 * moves on.
 */
export const PlaybackFailed: Story = {
  args: {
    tracks: sampleTracks.map((track, index) =>
      index === 0 ? { ...track, url: BROKEN_AUDIO_URL } : track,
    ),
  },
}

/** A visitor picks a filter: the list keeps only the songs carrying that tag. */
export const Filtered: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(await canvas.findByRole('button', { name: 'Wind' }))
    await waitFor(() => expect(canvas.getAllByRole('listitem')).toHaveLength(wind.length))
  },
}
