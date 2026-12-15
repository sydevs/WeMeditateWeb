import type { Story, StoryDefault } from '@ladle/react'
import { Input } from './Input'
import { StorySection, StoryWrapper } from '@/components/ladle'

export default {
  title: 'Atoms / Form',
} satisfies StoryDefault

/** A native text input on the chrome every form field shares. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection title="Basic Examples">
      <div className="flex max-w-xs flex-col gap-3">
        <Input aria-label="Text" placeholder="Text" type="text" />
        <Input aria-label="Email" placeholder="Email" type="email" />
        <Input aria-label="Number" placeholder="Number" type="number" />
      </div>
    </StorySection>

    <StorySection title="States">
      <div className="flex max-w-xs flex-col gap-3">
        <Input isInvalid aria-label="Invalid" defaultValue="invalid@email" type="email" />
        <Input disabled aria-label="Disabled" placeholder="Disabled" type="text" />
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Input'
