import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { MeditationPlayer } from './MeditationPlayer'

export default {
  title: 'Organisms',
} satisfies StoryDefault

const track = {
  url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
  title: 'Delving Deeper',
  credit: 'Shri Mataji Nirmala Devi',
  creditURL: '#',
  thumbnailURL: 'https://picsum.photos/seed/meditation1/400/400',
  duration: 485,
}

// The shape GET /api/meditations/:id/songs returns.
const musicTracks = ['Raag Durga', 'Raag Bhairavi', 'Raag Yaman'].map((title, index) => ({
  id: index + 1,
  title,
  url: `https://www.soundhelix.com/examples/mp3/SoundHelix-Song-${index + 2}.mp3`,
}))

// One image every two minutes, so a seek changes the frame.
const frames = [0, 120, 240, 360].map((timestamp, index) => ({
  timestamp,
  media: {
    type: 'image' as const,
    src: `https://picsum.photos/seed/meditation-pose${index + 1}/800/800`,
  },
}))

const player = { frames, subtitle: 'All pervading power', track }

/**
 * MeditationPlayer — a guided meditation's audio, with frames that follow the voice and optional
 * background music.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="It follows its own box, not the window: stacked when narrow, three columns when wide. The ring around the frame is the progress, and dragging it seeks."
      title="Widths"
    >
      <StorySection title="Narrow" variant="subsection">
        <div className="mx-auto max-w-md">
          <MeditationPlayer {...player} />
        </div>
      </StorySection>
      <StorySection title="Wide" variant="subsection">
        <MeditationPlayer {...player} />
      </StorySection>
    </StorySection>

    <StorySection
      description="With music, the speaker opens a panel with one slider for the voice and one for the music, and a button that changes the track."
      title="Background music"
    >
      <MeditationPlayer {...player} musicTracks={musicTracks} />
    </StorySection>

    <StorySection
      description="An embedded player sends its visitor on, to the website or to the app."
      title="Upsell"
    >
      <StorySection title={'upsell="web"'} variant="subsection">
        <MeditationPlayer {...player} upsell="web" />
      </StorySection>
      <StorySection title={'upsell="app"'} variant="subsection">
        <MeditationPlayer {...player} upsell="app" />
      </StorySection>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Meditation Player'
