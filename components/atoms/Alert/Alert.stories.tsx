import type { Meta, StoryObj } from '@storybook/react-vite'

import { House, RotateCw } from 'lucide-react'
import { fn } from 'storybook/test'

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
    color: 'primary',
    title: 'Thank You!',
    description: 'Your form has been submitted successfully.',
  },
}

/** A form that could not be sent: the message alone, which a screen reader hears at once. */
export const Failure: Story = {
  args: {
    color: 'danger',
    title: undefined,
    description: 'An unexpected error occurred. Please try again.',
  },
}

/** A failure with its ways out under the message, as a page that could not load offers them. */
export const WithActions: Story = {
  args: {
    color: 'danger',
    title: 'Connection Issue',
    description: 'Unable to connect. Please check your internet connection and try again.',
    actions: [
      { label: 'Try Again', icon: RotateCw, onClick: fn() },
      { label: 'Back to Home', icon: House, href: '/' },
    ],
  },
}
