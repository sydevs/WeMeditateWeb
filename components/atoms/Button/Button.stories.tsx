import type { Story, StoryDefault } from '@ladle/react'
import { PlayIcon } from '@heroicons/react/24/outline'
import { Button } from './Button'
import {
  StoryWrapper,
  StorySection,
  StoryGrid,
  StoryGridHeader,
  StoryGridHeaderRow,
  StoryGridHeaderCell,
  StoryGridBody,
  StoryGridRow,
  StoryGridCell,
} from '@/components/ladle'

export default {
  title: 'Atoms',
} satisfies StoryDefault

const VARIANTS = ['solid', 'flat', 'bordered', 'floating', 'ghost', 'link'] as const
const COLORS = ['primary', 'secondary', 'neutral'] as const
const SIZES = [
  { size: 'sm', icon: 'size-4' },
  { size: 'md', icon: 'size-5' },
  { size: 'lg', icon: 'size-6' },
] as const

function VariantGrid() {
  return (
    <StoryGrid>
      <StoryGridHeader>
        <StoryGridHeaderRow>
          <StoryGridHeaderCell />
          {COLORS.map((color) => (
            <StoryGridHeaderCell key={color}>{color}</StoryGridHeaderCell>
          ))}
        </StoryGridHeaderRow>
      </StoryGridHeader>
      <StoryGridBody>
        {VARIANTS.map((variant) => (
          <StoryGridRow key={variant}>
            <StoryGridCell isLabel>{variant}</StoryGridCell>
            {COLORS.map((color) => (
              <StoryGridCell key={color}>
                <div className="flex items-center gap-4">
                  <Button color={color} variant={variant}>
                    <PlayIcon aria-hidden className="size-5" />
                    Button
                  </Button>
                  <Button isIconOnly aria-label="Play" color={color} variant={variant}>
                    <PlayIcon aria-hidden className="size-5" />
                  </Button>
                </div>
              </StoryGridCell>
            ))}
          </StoryGridRow>
        ))}
      </StoryGridBody>
    </StoryGrid>
  )
}

/** Button: every variant in every colour, then its sizes, corners and states. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection title="Variants">
      <VariantGrid />
    </StorySection>

    <StorySection
      description="Bordered, ghost and link lighten from the dark surface's tokens. The rest look the same."
      surface="dark"
      title="Dark Surface"
    >
      <VariantGrid />
    </StorySection>

    <StorySection title="Shapes">
      <div className="flex flex-wrap items-center gap-4">
        {(['sm', 'full'] as const).map((radius) => (
          <div key={radius} className="flex items-center gap-4">
            <Button color="primary" radius={radius}>
              radius {radius}
            </Button>
            <Button isIconOnly aria-label="Play" color="primary" radius={radius}>
              <PlayIcon aria-hidden className="size-5" />
            </Button>
          </div>
        ))}
      </div>
    </StorySection>

    <StorySection title="States">
      <div className="flex flex-wrap items-center gap-4">
        <Button disabled color="primary">
          Disabled
        </Button>
        <Button isLoading color="primary">
          Loading
        </Button>
        <Button isIconOnly isLoading aria-label="Play" color="primary" radius="full">
          <PlayIcon aria-hidden className="size-5" />
        </Button>
        <Button color="primary" href="/meditations">
          A link
        </Button>
      </div>
    </StorySection>

    <StorySection
      description="On a touch screen, sm and md labelled buttons are drawn 44px tall. Icon-only buttons keep their size and take clicks over 44px."
      title="Sizes"
    >
      <div className="flex flex-wrap items-center gap-4">
        {SIZES.map(({ size, icon }) => (
          <div key={size} className="flex items-center gap-4">
            <Button color="primary" size={size}>
              <PlayIcon aria-hidden className={icon} />
              Size {size}
            </Button>
            <Button isIconOnly aria-label="Play" color="primary" size={size}>
              <PlayIcon aria-hidden className={icon} />
            </Button>
          </div>
        ))}
      </div>
    </StorySection>
  </StoryWrapper>
)

Default.storyName = 'Button'
