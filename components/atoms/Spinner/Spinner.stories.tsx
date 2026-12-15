import type { Story, StoryDefault } from '@ladle/react'
import { Spinner } from './Spinner'
import { StorySection, StoryWrapper } from '@/components/ladle'

export default {
  title: 'Atoms',
} satisfies StoryDefault

/** A loading ring. It takes the text colour around it, so it has no colour of its own. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection title="Colors">
      <div className="flex items-center gap-6">
        <span className="text-teal-600">
          <Spinner />
        </span>
        <span className="text-gray-700">
          <Spinner />
        </span>
      </div>
    </StorySection>

    <StorySection title="Sizes">
      <div className="flex items-center gap-6">
        <Spinner size="sm" />
        <Spinner size="md" />
        <Spinner size="lg" />
      </div>
    </StorySection>
  </StoryWrapper>
)

Default.storyName = 'Spinner'
