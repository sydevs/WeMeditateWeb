import type { Meta, StoryObj } from '@storybook/react-vite'

import { fn } from 'storybook/test'

import { ErrorFallback } from '@/components/molecules/ErrorFallback'
import { ErrorType } from '@/lib/errors/error-type'

const meta = {
  component: ErrorFallback,
  parameters: { frame: 'panel' },
  args: {
    error: new Error('Route aborted with 404'),
    errorType: ErrorType.CLIENT,
    resetError: fn(),
  },
} satisfies Meta<typeof ErrorFallback>

export default meta

type Story = StoryObj<typeof meta>

/** The error page for an address that leads nowhere: a 404. */
export const Default: Story = {}

/**
 * The error page when SahajCloud fails and no page can be built. It links the status page, where
 * one is configured: the only kind that does.
 */
export const ServerError: Story = {
  args: {
    error: new Error('Route aborted with a server error'),
    errorType: ErrorType.SERVER,
    statusPageUrl: 'https://status.example.com',
  },
}

/** The visitor's device cannot reach our servers, or a request timed out: the error boundary's wording. */
export const Offline: Story = {
  args: { error: new Error('fetch failed'), errorType: ErrorType.NETWORK },
}

/** Anything else that threw while the page rendered, which the error boundary words generically. */
export const Unexpected: Story = {
  args: {
    error: new TypeError("Cannot read properties of undefined (reading 'data')"),
    errorType: ErrorType.UNKNOWN,
  },
}

/** A development build: the error's type and message sit under the wording, for a developer. */
export const Detailed: Story = { args: { detailed: true } }
