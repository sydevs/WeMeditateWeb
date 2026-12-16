import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection, sampleTracks } from '@/components/ladle'

import { AudioPlayer } from './AudioPlayer'

import { usePlaylistAudioPlayer } from '@/hooks/audio'

export default {
  title: 'Molecules',
} satisfies StoryDefault

// The hook belongs to whichever component owns the playing track; this stands in for that parent.
function PlaylistPlayer() {
  const [state, controls] = usePlaylistAudioPlayer({ tracks: sampleTracks })

  return <AudioPlayer controls={controls} state={state} />
}

/** AudioPlayer — the transport controls for a playlist. It renders what its parent's hook holds. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="Play, previous and next, the scrubber and the volume, over the sample songs."
      title="Default"
    >
      <div className="max-w-md">
        <PlaylistPlayer />
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Audio Player'
