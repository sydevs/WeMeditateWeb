import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ComponentProps } from 'react'

import { useState } from 'react'
import { fn } from 'storybook/test'

import { Playlist } from '@/components/molecules/Playlist'
import { sampleFilters, sampleTracks } from '@/components/storybook'

// The parent owns the playing song and the filter; this stands in for that parent.
function Harness(props: ComponentProps<typeof Playlist>) {
  const [current, setCurrent] = useState(props.currentTrackIndex)
  const [filter, setFilter] = useState(props.selectedFilter)

  return (
    <Playlist
      {...props}
      currentTrackIndex={current}
      selectedFilter={filter}
      onFilterChange={(id) => setFilter(id === filter ? undefined : id)}
      onTrackClick={(index) => {
        setCurrent(index)
        props.onTrackClick(index)
      }}
    />
  )
}

const meta = {
  component: Playlist,
  parameters: { frame: 'panel' },
  args: {
    title: 'Playlist',
    tracks: sampleTracks,
    filters: sampleFilters,
    currentTrackIndex: 0,
    onTrackClick: fn(),
  },
  // The harness reads these two once, so a new value starts it over.
  render: (args) => <Harness key={`${args.currentTrackIndex}:${args.selectedFilter}`} {...args} />,
} satisfies Meta<typeof Playlist>

export default meta

type Story = StoryObj<typeof meta>

/** The music library's list: each song with its length, a row of filters above, the playing song marked. */
export const Default: Story = {}

/**
 * A filter pressed: the list narrows to the songs with that tag, and the playing song keeps its
 * mark, wherever its row now sits.
 */
export const Filtered: Story = { args: { selectedFilter: 'vocal', currentTrackIndex: 6 } }
