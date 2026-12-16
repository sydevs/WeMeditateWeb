import type { Story, StoryDefault } from '@ladle/react'

import { Play, Share2, X } from 'lucide-react'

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

import { Button } from './Button'

export default {
  title: 'Atoms',
} satisfies StoryDefault

const colors = ['primary', 'secondary', 'neutral'] as const
const variants = ['solid', 'flat', 'bordered', 'ghost', 'floating', 'link'] as const
// A glyph alone is no link: the circles leave that one out.
const iconVariants = variants.filter((variant) => variant !== 'link')
const sizes = ['sm', 'md', 'lg'] as const
const radii = ['sm', 'full'] as const

/** The colour × variant matrix, which the light and the dark surface both show. */
const LabelledGrid = () => (
  <StoryGrid>
    <StoryGridHeader>
      <StoryGridHeaderRow>
        <StoryGridHeaderCell />
        {variants.map((variant) => (
          <StoryGridHeaderCell key={variant}>{variant}</StoryGridHeaderCell>
        ))}
      </StoryGridHeaderRow>
    </StoryGridHeader>
    <StoryGridBody>
      {colors.map((color) => (
        <StoryGridRow key={color}>
          <StoryGridCell isLabel>{color}</StoryGridCell>
          {variants.map((variant) => (
            <StoryGridCell key={variant}>
              <Button color={color} variant={variant}>
                Button
              </Button>
            </StoryGridCell>
          ))}
        </StoryGridRow>
      ))}
    </StoryGridBody>
  </StoryGrid>
)

/**
 * Button — the one control component, a `<button>` until it is given an `href`. Its `variant`,
 * `color`, `size`, `radius` and `isIconOnly` names match SahajAtlasWeb's Button; the colours are
 * this site's own.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection description="Colour × variant." title="Variants">
      <LabelledGrid />
    </StorySection>

    <StorySection
      description="The same colour × variant matrix as icon-only circles (`isIconOnly radius=full`)."
      title="Variants (icon only)"
    >
      <StoryGrid>
        <StoryGridHeader>
          <StoryGridHeaderRow>
            <StoryGridHeaderCell />
            {iconVariants.map((variant) => (
              <StoryGridHeaderCell key={variant}>{variant}</StoryGridHeaderCell>
            ))}
          </StoryGridHeaderRow>
        </StoryGridHeader>
        <StoryGridBody>
          {colors.map((color) => (
            <StoryGridRow key={color}>
              <StoryGridCell isLabel>{color}</StoryGridCell>
              {iconVariants.map((variant) => (
                <StoryGridCell key={variant}>
                  <Button
                    isIconOnly
                    aria-label={`${color} ${variant}`}
                    color={color}
                    radius="full"
                    variant={variant}
                  >
                    <Play className="size-5" />
                  </Button>
                </StoryGridCell>
              ))}
            </StoryGridRow>
          ))}
        </StoryGridBody>
      </StoryGrid>
    </StorySection>

    <StorySection
      description="Bordered, ghost and link lighten from the dark surface's tokens. The rest look the same."
      surface="dark"
      title="Variants (dark surface)"
    >
      <LabelledGrid />
    </StorySection>

    <StorySection
      description="On a touch screen, sm and md labelled buttons are drawn 44px tall."
      title="Sizes"
    >
      <div className="flex flex-wrap items-center gap-2">
        {sizes.map((size) => (
          <Button key={size} color="primary" size={size}>
            {size}
          </Button>
        ))}
      </div>
    </StorySection>

    <StorySection
      description="`radius` is independent of what's inside. `full` is a pill on a labelled button and a circle on an icon-only one."
      title="Shapes"
    >
      <div className="flex flex-wrap items-center gap-2">
        {radii.map((radius) => (
          <Button key={radius} color="primary" radius={radius} variant="flat">
            radius={radius}
          </Button>
        ))}
      </div>
    </StorySection>

    <StorySection
      description="`disabled` fades the button and blocks it. `isLoading` does the same with a spinner, which takes the glyph's place on an icon-only button. An `href` makes it a link."
      title="States"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button isLoading color="primary">
          Loading
        </Button>
        <Button isIconOnly isLoading aria-label="Play" color="primary" radius="full">
          <Play className="size-5" />
        </Button>
        <Button disabled color="primary">
          Disabled
        </Button>
        <Button color="primary" href="#" variant="flat">
          As link
        </Button>
      </div>
    </StorySection>

    <StorySection
      description="`isIconOnly` squares the width against the size scale. It keeps its drawn size on a touch screen and takes clicks over 44px."
      title="Widths"
    >
      <div className="flex flex-col gap-4">
        {radii.map((radius) => (
          <div key={radius} className="flex flex-wrap items-center gap-2">
            {sizes.map((size) => (
              <Button
                key={size}
                isIconOnly
                aria-label={`${radius} ${size}`}
                color="primary"
                radius={radius}
                size={size}
                variant="flat"
              >
                <Play className="size-5" />
              </Button>
            ))}
          </div>
        ))}
      </div>
    </StorySection>

    <StorySection
      description="A row of controls over a player: labelled ones first, the quiet close last."
      inContext={true}
      title="Examples"
    >
      <div className="flex max-w-md items-center gap-2 rounded-lg border border-gray-200 p-2">
        <Button color="primary" size="sm">
          <Play className="size-4" />
          Play
        </Button>
        <Button size="sm" variant="flat">
          <Share2 className="size-4" />
          Share
        </Button>
        <Button isIconOnly aria-label="Close" className="ml-auto" size="sm" variant="ghost">
          <X className="size-5" />
        </Button>
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Button'
