import type { Story, StoryDefault } from '@ladle/react'
import { Image } from './Image'
import { StorySection, StoryWrapper } from '@/components/ladle'

// The grid is `max-w-4xl` with a 16px gap, so a cell caps at (896 - 32) / 3 = 288px.
const THIRD_OF_4XL = '(min-width: 640px) 288px, 100vw'
const MAX_W_SM = '(min-width: 384px) 384px, 100vw'

const RATIOS = ['square', '4-3', '3-2', 'video', 'ultrawide'] as const

export default {
  title: 'Atoms',
} satisfies StoryDefault

/** Image showcasing the aspect ratios and the placeholder states. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection title="Aspect Ratios">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl">
        {RATIOS.map((ratio) => (
          <div key={ratio}>
            <p className="text-sm text-gray-700 mb-2">{ratio}</p>
            <Image
              alt={`An image cropped to ${ratio}`}
              aspectRatio={ratio}
              sizes={THIRD_OF_4XL}
              src="https://picsum.photos/id/10/1600/900"
            />
          </div>
        ))}
      </div>
    </StorySection>

    <StorySection title="States">
      <StorySection
        description="With no src the placeholder keeps the box, so the layout still holds."
        title="No image"
        variant="subsection"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl">
          <Image alt="Neutral" aspectRatio="4-3" sizes={THIRD_OF_4XL} src="" />
          <Image
            alt="Primary"
            aspectRatio="4-3"
            placeholderVariant="primary"
            sizes={THIRD_OF_4XL}
            src=""
          />
        </div>
      </StorySection>

      <StorySection
        description="A natural-flow image (forceAspectRatio false) whose load fails falls back to its aspectRatio, so the error icon stays visible instead of collapsing to 0px."
        title="Failed load"
        variant="subsection"
      >
        <div className="max-w-sm">
          <Image
            alt="A broken natural-flow image"
            aspectRatio="video"
            forceAspectRatio={false}
            sizes={MAX_W_SM}
            src="/this-image-does-not-exist.jpg"
          />
        </div>
      </StorySection>
    </StorySection>
  </StoryWrapper>
)

Default.storyName = 'Image'
