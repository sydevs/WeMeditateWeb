import type { Story, StoryDefault } from '@ladle/react'
import type { PlaylistProps } from './Playlist'

import { useState } from 'react'

import { StoryWrapper, StorySection, sampleFilters, sampleTracks } from '@/components/ladle'

import { Playlist } from './Playlist'

export default {
  title: 'Molecules',
} satisfies StoryDefault

const fewTracks = sampleTracks.slice(0, 4)
const undatedTracks = fewTracks.map((track) => ({ ...track, duration: 0 }))

// The parent owns the playing track; this stands in for that parent.
function Songs(props: Omit<PlaylistProps, 'currentTrackIndex' | 'onTrackClick' | 'title'>) {
  const [current, setCurrent] = useState(0)

  return (
    <Playlist
      {...props}
      currentTrackIndex={current}
      title="Meditation music"
      onTrackClick={setCurrent}
    />
  )
}

function FilteredSongs() {
  const [filter, setFilter] = useState<string | null>(null)

  return (
    <Songs
      filters={sampleFilters}
      selectedFilter={filter}
      tracks={sampleTracks}
      onFilterChange={(id) => setFilter(filter === id ? null : id)}
    />
  )
}

/** Playlist — the songs of a music library, with the playing one marked. Press a row to play it. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection title="Variants">
      <StorySection title="Minimal" variant="subsection">
        <div className="max-w-md">
          <Songs tracks={fewTracks} />
        </div>
      </StorySection>
      <StorySection
        description="A filter narrows the list to one tag. Press it again to clear it."
        title="Maximal"
        variant="subsection"
      >
        <div className="max-w-md">
          <FilteredSongs />
        </div>
      </StorySection>
    </StorySection>

    <StorySection
      description="In a box shorter than its list, the rows scroll under the title."
      title="Scrolling"
    >
      <div className="h-96 max-w-md">
        <Songs tracks={sampleTracks} />
      </div>
    </StorySection>

    <StorySection
      description="A song whose length SahajCloud has not measured shows none."
      title="Without durations"
    >
      <div className="max-w-md">
        <Songs tracks={undatedTracks} />
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Playlist'
