import type { Meta, StoryObj } from '@storybook/react-vite'

import { Spinner } from '@/components/atoms/Spinner'

const meta = {
  component: Spinner,
  args: { label: 'Loading related meditations', size: 'lg' },
} satisfies Meta<typeof Spinner>

export default meta

type Story = StoryObj<typeof meta>

/** A block waiting on its read: the ring, and the name of what is loading for a screen reader. */
export const Default: Story = {}
