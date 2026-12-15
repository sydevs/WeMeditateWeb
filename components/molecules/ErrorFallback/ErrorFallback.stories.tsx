import type { Story, StoryDefault } from '@ladle/react'

import { useState } from 'react'
import * as Sentry from '@sentry/react'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { ErrorFallback } from './ErrorFallback'

import { Button } from '@/components/atoms'
import { ErrorType } from '@/lib/errors/error-type'

export default {
  title: 'Molecules',
} satisfies StoryDefault

const error = new Error('Cannot read property "data" of undefined')

const cases: { type: ErrorType; note: string }[] = [
  { type: ErrorType.CLIENT, note: 'A 404, or any other request the server refused.' },
  {
    type: ErrorType.SERVER,
    note: 'SahajCloud answered with a 5xx. The only kind that links the status page, where one is configured.',
  },
  { type: ErrorType.NETWORK, note: 'No answer at all: offline, or a timeout.' },
  { type: ErrorType.UNKNOWN, note: 'Anything thrown that matches none of the above.' },
]

/** Throws while rendering once pressed, as a broken component would. */
function ThrowErrorButton() {
  const [shouldThrow, setShouldThrow] = useState(false)

  if (shouldThrow) {
    throw new Error('Test error thrown from component')
  }

  return <Button onClick={() => setShouldThrow(true)}>Throw an error</Button>
}

/**
 * ErrorFallback — the screen that replaces a page which failed to load or to render. The error's
 * kind picks the title and the sentence; the two actions are the same for all.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="One per kind of error. The kind is detected from the error, or named by the route that already knows it."
      title="Variants"
    >
      {cases.map(({ type, note }) => (
        <StorySection key={type} description={note} title={type} variant="subsection">
          <ErrorFallback
            error={error}
            errorType={type}
            resetError={() => {}}
            statusPageUrl="https://status.example.com"
          />
        </StorySection>
      ))}
    </StorySection>

    <StorySection
      description="`showDetails` adds the thrown message, for a developer. Both call sites pass it in development only."
      title="Technical details"
    >
      <ErrorFallback showDetails error={error} resetError={() => {}} />
    </StorySection>

    <StorySection
      description="Inside an error boundary. Throw the error, then press Try Again to bring the component back."
      inContext={true}
      title="Examples"
    >
      <Sentry.ErrorBoundary
        fallback={({ error: thrown, resetError }) => (
          <ErrorFallback error={thrown as Error} resetError={resetError} />
        )}
      >
        <ThrowErrorButton />
      </Sentry.ErrorBoundary>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Error Fallback'
