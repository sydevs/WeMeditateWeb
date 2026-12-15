import type { Story, StoryDefault } from '@ladle/react'
import { AudioPlayer, Track } from './AudioPlayer'
import { usePlaylistAudioPlayer } from '@/hooks/audio'
import { StoryWrapper, StorySection } from '@/components/ladle'

export default {
  title: 'Molecules',
} satisfies StoryDefault

// Sample audio tracks for stories
const sampleTracks: Track[] = [
  {
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    title: 'Morning Meditation',
    credit: 'Rishi Nair',
    creditURL: '#',
    thumbnailURL: 'https://picsum.photos/seed/music1/200/200',
    duration: 196, // 3:16
  },
  {
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    title: 'Ocean Waves',
    credit: 'Koushik Aithal',
    creditURL: '#',
    thumbnailURL: 'https://picsum.photos/seed/music2/200/200',
    duration: 242, // 4:02
  },
  {
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
    title: 'Forest Ambience',
    credit: 'Sarah Chen',
    creditURL: '#',
    thumbnailURL: 'https://picsum.photos/seed/music3/200/200',
    duration: 318, // 5:18
  },
  {
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
    title: 'Peaceful Piano',
    credit: 'David Martinez',
    creditURL: '#',
    thumbnailURL: 'https://picsum.photos/seed/music4/200/200',
    duration: 281, // 4:41
  },
]

/**
 * The wiring every consumer writes: the hook held by whichever component owns
 * the playing track. `AudioPlayer` itself only renders what the hook holds.
 */
function PlaylistPlayer({ tracks }: { tracks: Track[] }) {
  const [state, controls] = usePlaylistAudioPlayer({ tracks })

  return <AudioPlayer controls={controls} state={state} />
}

/** AudioPlayer: the transport controls for a playlist. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection title="Basic Examples">
      <div className="max-w-md">
        <PlaylistPlayer tracks={sampleTracks} />
      </div>
    </StorySection>
  </StoryWrapper>
)

Default.storyName = 'Audio Player'
