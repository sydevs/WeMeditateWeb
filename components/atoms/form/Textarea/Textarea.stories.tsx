import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { Textarea } from './Textarea'

export default {
  title: 'Atoms / Inputs',
} satisfies StoryDefault

/** Textarea — the multiline sibling of Input, on the same field chrome. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection description="A plain multiline input." title="Default">
      <div className="max-w-sm">
        <Textarea aria-label="Your message" placeholder="Your message" rows={4} />
      </div>
    </StorySection>

    <StorySection
      description="`isInvalid` swaps to the error border and sets aria-invalid (pair it with an aria-describedby error message). `disabled` dims the field and blocks it."
      title="States"
    >
      <div className="flex max-w-sm flex-col gap-3">
        <Textarea isInvalid aria-label="Invalid" defaultValue="Too short" rows={3} />
        <Textarea disabled aria-label="Disabled" defaultValue="Read only" rows={3} />
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Textarea'
