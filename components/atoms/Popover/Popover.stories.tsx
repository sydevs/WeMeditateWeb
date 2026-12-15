import type { Story, StoryDefault } from '@ladle/react'
import { Popover } from './Popover'
import { Button } from '@/components/atoms/Button'
import { StorySection, StoryWrapper } from '@/components/ladle'

export default {
  title: 'Atoms',
} satisfies StoryDefault

const panel = <p className="p-4 text-sm text-gray-700">Anything can go in the panel.</p>

/**
 * A panel of rich content opened from a control. Focus moves into it, and
 * Escape or a click outside closes it.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection title="Basic Examples">
      <Popover>
        <Popover.Trigger>
          <Button variant="bordered">Open</Button>
        </Popover.Trigger>
        <Popover.Content aria-label="Example">{panel}</Popover.Content>
      </Popover>
    </StorySection>

    <StorySection
      description="Each one flips when its side has no room."
      title="Sides and Alignment"
    >
      <div className="flex flex-wrap gap-8">
        {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
          <Popover key={side}>
            <Popover.Trigger>
              <Button variant="bordered">{side}</Button>
            </Popover.Trigger>
            <Popover.Content align="start" aria-label={side} side={side}>
              {panel}
            </Popover.Content>
          </Popover>
        ))}
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Popover'
