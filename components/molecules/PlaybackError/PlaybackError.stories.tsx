import type { Meta, StoryObj } from '@storybook/react-vite'

import { fn } from 'storybook/test'

import { PlaybackError } from '@/components/molecules/PlaybackError'

const meta = {
  component: PlaybackError,
  parameters: { frame: 'panel' },
  args: { onRetry: fn() },
} satisfies Meta<typeof PlaybackError>

export default meta

type Story = StoryObj<typeof meta>

/** A song or a guided voice that did not load. */
export const Default: Story = {}
