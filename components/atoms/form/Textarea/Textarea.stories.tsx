import type { Story, StoryDefault } from '@ladle/react'
import { Textarea } from './Textarea'
import { StorySection, StoryWrapper } from '@/components/ladle'

export default {
  title: 'Atoms / Form',
} satisfies StoryDefault

/** A native multi-line field on the chrome every form field shares. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection title="Basic Examples">
      <div className="max-w-md">
        <Textarea aria-label="Message" placeholder="Your message" rows={4} />
      </div>
    </StorySection>

    <StorySection title="States">
      <div className="flex max-w-md flex-col gap-3">
        <Textarea isInvalid aria-label="Invalid" defaultValue="Too short" rows={3} />
        <Textarea disabled aria-label="Disabled" placeholder="Disabled" rows={3} />
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Textarea'
