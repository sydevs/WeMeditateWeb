import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection, sampleFilters, sampleTracks } from '@/components/ladle'

import { MusicLibrary } from './MusicLibrary'

export default {
  title: 'Organisms',
} satisfies StoryDefault

/** MusicLibrary — a playlist with its player: the playing song's art and controls beside the list. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="Two columns from md, stacked below it. Next plays the songs in a shuffled order."
      title="Default"
    >
      <MusicLibrary filters={sampleFilters} tracks={sampleTracks} />
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Music Library'
