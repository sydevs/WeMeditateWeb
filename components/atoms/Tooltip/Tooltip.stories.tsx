import type { Story, StoryDefault } from '@ladle/react'

import { Repeat } from 'lucide-react'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { Tooltip } from './Tooltip'

import { Button } from '@/components/atoms/Button'

export default {
  title: 'Atoms',
} satisfies StoryDefault

/**
 * Tooltip — a short hint shown on mouse hover and on keyboard focus, on Radix. It flips or shifts
 * to stay on screen.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="Hover the button, or Tab to it. It opens after a short delay on hover, and at once on focus."
      title="Default"
    >
      <Tooltip label="Change background music track">
        <Button isIconOnly aria-label="Change music" radius="full" variant="ghost">
          <Repeat className="size-5" />
        </Button>
      </Tooltip>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Tooltip'
