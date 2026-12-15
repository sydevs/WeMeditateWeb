import type { Story, StoryDefault } from '@ladle/react'
import { Checkbox } from './Checkbox'
import { StorySection, StoryWrapper } from '@/components/ladle'

export default {
  title: 'Atoms / Form',
} satisfies StoryDefault

/** A native checkbox. Its children are its label. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection title="Basic Examples">
      <Checkbox>Unchecked</Checkbox>
      <Checkbox defaultChecked>Checked</Checkbox>
      <Checkbox aria-label="No visible label" />
    </StorySection>

    <StorySection title="States">
      <Checkbox isInvalid>Invalid</Checkbox>
      <Checkbox disabled>Disabled</Checkbox>
      <Checkbox defaultChecked disabled>
        Disabled, checked
      </Checkbox>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Checkbox'
