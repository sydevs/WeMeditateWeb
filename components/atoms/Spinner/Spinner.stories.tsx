import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { Spinner } from './Spinner'

export default {
  title: 'Atoms',
} satisfies StoryDefault

const sizes = ['sm', 'md', 'lg'] as const

/** Spinner — a pure-CSS loading ring. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection title="Sizes">
      <div className="flex flex-wrap gap-8">
        {sizes.map((size) => (
          <StorySection key={size} title={size} variant="subsection">
            <Spinner size={size} />
          </StorySection>
        ))}
      </div>
    </StorySection>

    <StorySection
      description="It takes the text colour around it, so it has no colour prop."
      title="Colors"
    >
      <div className="flex items-center gap-6">
        <span className="text-teal-600">
          <Spinner />
        </span>
        <span className="text-coral-600">
          <Spinner />
        </span>
        <span className="text-gray-700">
          <Spinner />
        </span>
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Spinner'
