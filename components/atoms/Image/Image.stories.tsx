import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { Image } from './Image'

export default {
  title: 'Atoms',
} satisfies StoryDefault

const ratios = ['square', '4-3', '3-2', 'video', 'ultrawide'] as const

// The grid is `max-w-4xl` with a 16px gap, so a cell caps at (896 - 32) / 3 = 288px.
const THIRD_OF_4XL = '(min-width: 640px) 288px, 100vw'

/**
 * Image — an image with a reserved box, a shimmer while a new `src` loads, and an icon where one
 * fails.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="`aspectRatio` crops one 16:9 photograph to each ratio."
      title="Shapes"
    >
      <div className="grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-3">
        {ratios.map((ratio) => (
          <StorySection key={ratio} title={ratio} variant="subsection">
            <Image
              alt={`A landscape cropped to ${ratio}`}
              aspectRatio={ratio}
              sizes={THIRD_OF_4XL}
              src="https://picsum.photos/seed/image-shapes/1600/900"
            />
          </StorySection>
        ))}
      </div>
    </StorySection>

    <StorySection
      description="With no `src`, or one that fails to load, the placeholder keeps the box, so the layout holds."
      title="States"
    >
      <div className="grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-3">
        <StorySection title="No image" variant="subsection">
          <Image alt="Neutral" aspectRatio="4-3" sizes={THIRD_OF_4XL} src="" />
        </StorySection>
        <StorySection title={'No image, placeholderVariant="primary"'} variant="subsection">
          <Image
            alt="Primary"
            aspectRatio="4-3"
            placeholderVariant="primary"
            sizes={THIRD_OF_4XL}
            src=""
          />
        </StorySection>
        <StorySection title="Failed load, at its own ratio" variant="subsection">
          <Image
            alt="Broken"
            aspectRatio="4-3"
            forceAspectRatio={false}
            sizes={THIRD_OF_4XL}
            src="/this-image-does-not-exist.jpg"
          />
        </StorySection>
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Image'
