import type { Meta, StoryObj } from '@storybook/react-vite'

import { Alert } from '@/components/atoms/Alert'

const meta = {
  component: Alert,
  parameters: { frame: 'panel' },
  args: {
    title: 'Content Not Found',
    description: 'This content is not available. It may have been moved or deleted.',
  },
} satisfies Meta<typeof Alert>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** A form that was sent. */
export const Success: Story = {
  args: {
    status: 'success',
    title: 'Thank You!',
    description: 'Your form has been submitted successfully.',
  },
}

/** A form that could not be sent: the message alone, which a screen reader hears at once. */
export const Failure: Story = {
  args: {
    status: 'failure',
    title: undefined,
    description: 'An unexpected error occurred. Please try again.',
  },
}
