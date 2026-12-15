import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { Popover } from './Popover'

import { Button } from '@/components/atoms/Button'

export default {
  title: 'Atoms',
} satisfies StoryDefault

/**
 * Popover — a panel of rich content opened from a control, on Radix. Focus moves into it, and
 * Escape or a click outside closes it.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="The panel opens on `side` and flips or shifts to stay on screen. It is portaled, so an overflow ancestor never clips it."
      title="Placement"
    >
      <div className="flex flex-wrap gap-6">
        {(['bottom', 'top', 'left', 'right'] as const).map((side) => (
          <StorySection key={side} title={`side="${side}"`} variant="subsection">
            <Popover>
              <Popover.Trigger>
                <Button variant="bordered">Open {side}</Button>
              </Popover.Trigger>
              <Popover.Content aria-label={`Opens ${side}`} side={side}>
                <div className="p-3 text-sm">Opens {side}</div>
              </Popover.Content>
            </Popover>
          </StorySection>
        ))}
      </div>
    </StorySection>

    <StorySection
      description="`align` picks the edge of the trigger the panel lines up with."
      title="Alignment"
    >
      <div className="flex flex-wrap gap-6">
        {(['start', 'center', 'end'] as const).map((align) => (
          <StorySection key={align} title={`align="${align}"`} variant="subsection">
            <Popover>
              <Popover.Trigger>
                <Button variant="bordered">Open</Button>
              </Popover.Trigger>
              <Popover.Content align={align} aria-label={`Lines up with the ${align}`}>
                <div className="w-64 p-3 text-sm">Lines up with the {align}</div>
              </Popover.Content>
            </Popover>
          </StorySection>
        ))}
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Popover'
