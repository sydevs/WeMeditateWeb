import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ComponentProps } from 'react'

import { AudioPlayer } from '@/components/molecules/AudioPlayer'
import { sampleTracks } from '@/components/storybook'
import { usePlaylistAudioPlayer } from '@/hooks/audio'

// The hook belongs to whichever component owns the playing track; this stands in for that parent.
function Harness() {
  const [state, controls] = usePlaylistAudioPlayer({ tracks: sampleTracks })

  return <AudioPlayer controls={controls} state={state} />
}

const meta = {
  component: AudioPlayer,
  parameters: { frame: 'panel' },
  render: () => <Harness />,
} satisfies Meta<typeof AudioPlayer>

export default meta

// The harness holds `state` and `controls`, so no story passes either.
type Story = StoryObj<Partial<ComponentProps<typeof AudioPlayer>>>

/** The transport under a music library's playlist: press play and the sample songs play in turn. */
export const Default: Story = {}
