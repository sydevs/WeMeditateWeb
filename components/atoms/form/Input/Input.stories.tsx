import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { Input } from './Input'

export default {
  title: 'Atoms / Inputs',
} satisfies StoryDefault

/**
 * Input — a native text input on the chrome every form field shares. Every example carries its own
 * `aria-label`, because the atom takes its name from the caller.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection description="Native `type` variants all draw the same box." title="Variants">
      <div className="flex max-w-sm flex-col gap-3">
        <Input aria-label="Your name" placeholder="Your name" type="text" />
        <Input aria-label="Email address" placeholder="Email address" type="email" />
        <Input aria-label="How many people?" placeholder="How many people?" type="number" />
      </div>
    </StorySection>

    <StorySection
      description="`isInvalid` swaps to the error border and sets aria-invalid (pair it with an aria-describedby error message). `disabled` dims the field and blocks it."
      title="States"
    >
      <div className="flex max-w-sm flex-col gap-3">
        <Input isInvalid aria-label="Invalid" defaultValue="not-an-email" type="email" />
        <Input disabled aria-label="Disabled" defaultValue="Read only" />
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Input'
