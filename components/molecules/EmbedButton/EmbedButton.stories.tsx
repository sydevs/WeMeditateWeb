import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection } from '@/components/ladle'

// The implementation, not the ClientOnly barrel, so it renders here without a Suspense round trip.
import { EmbedButton } from './EmbedButton'

export default {
  title: 'Molecules',
} satisfies StoryDefault

// Ladle is served from its own host, so the snippets name production's origin instead.
const ORIGIN = 'https://wemeditate.com'

/**
 * EmbedButton — opens a popover holding a ready-to-copy iframe snippet for one content item's embed
 * route.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="Press Embed for the snippet. Copy says “Copied!” on the button itself. A lecture differs only in its path."
      title="Variants"
    >
      <div className="flex flex-wrap gap-8">
        <StorySection title="Meditation" variant="subsection">
          <EmbedButton
            embedPath="/meditations/123/embed"
            origin={ORIGIN}
            title="Morning Meditation"
          />
        </StorySection>
        <StorySection title="Lecture" variant="subsection">
          <EmbedButton embedPath="/lectures/456/embed" origin={ORIGIN} title="Lecture on Joy" />
        </StorySection>
      </div>
    </StorySection>

    <StorySection
      description="A locale other than English prefixes the embed path."
      title="Locales"
    >
      <div className="flex flex-wrap gap-8">
        <StorySection title="English — no prefix" variant="subsection">
          <EmbedButton embedPath="/meditations/123/embed" locale="en" origin={ORIGIN} />
        </StorySection>
        <StorySection title="Spanish — /es" variant="subsection">
          <EmbedButton embedPath="/meditations/123/embed" locale="es" origin={ORIGIN} />
        </StorySection>
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Embed Button'
