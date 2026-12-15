import type { Story, StoryDefault } from '@ladle/react'
import { Tooltip } from './Tooltip'
import { Button } from '@/components/atoms/Button'
import { StorySection, StoryWrapper } from '@/components/ladle'
import { Repeat } from 'lucide-react'

export default {
  title: 'Atoms',
} satisfies StoryDefault

/**
 * Tooltip showing a short hint on hover or keyboard focus. Viewport-aware
 * (flips/shifts near edges) and portaled so it is never clipped.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection title="Basic Examples">
      <p className="mb-6 max-w-prose text-sm text-gray-700">
        Hover (or tab to) the trigger to reveal the tooltip. It appears after a short delay on hover
        and immediately on keyboard focus.
      </p>
      <Tooltip label="Change background music track">
        <Button isIconOnly aria-label="Shuffle music track" radius="full" variant="ghost">
          <Repeat className="size-5" />
        </Button>
      </Tooltip>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Tooltip'
