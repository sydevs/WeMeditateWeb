import type { Story, StoryDefault } from '@ladle/react'
import type { ResolvedCardItem } from '@/lib/content/blocks'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { RelatedContent } from './RelatedContent'

export default {
  title: 'Organisms',
} satisfies StoryDefault

const card = (
  id: number,
  title: string,
  seed: string,
  durationMinutes?: number,
): ResolvedCardItem => ({
  id,
  title,
  href: '#',
  thumbnailSrc: `https://picsum.photos/seed/${seed}/800/450`,
  aspectRatio: 'video',
  playButton: true,
  durationMinutes,
})

const meditations: ResolvedCardItem[] = [
  card(1, 'Meditation for Vishuddhi', 'rc-med-1', 19),
  card(2, 'Meditation for Nabhi', 'rc-med-2', 18),
  card(3, 'Meditation for Agnya', 'rc-med-3', 20),
  card(4, 'Meditation for Mooladhara', 'rc-med-4', 18),
]

const lectures: ResolvedCardItem[] = [
  card(1, 'Truth Has to Be Experienced', 'rc-lec-1', 16),
  card(2, 'The Kundalini Cleanses and Nourishes', 'rc-lec-2', 8),
  card(3, "Who Is This 'I'?", 'rc-lec-3', 10),
]

/**
 * RelatedContent — the titled list under a player: related lectures below a meditation, related
 * meditations below a lecture.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="One component for both; the route picks the title and the items."
      title="Variants"
    >
      <StorySection title="Below a lecture" variant="subsection">
        <RelatedContent items={meditations} title="Related meditations" />
      </StorySection>
      <StorySection title="Below a meditation" variant="subsection">
        <RelatedContent items={lectures} title="Related lectures" />
      </StorySection>
    </StorySection>

    <StorySection
      description="No matches, or a failed read, renders nothing, not a bare heading (empty below)."
      title="Empty"
    >
      <RelatedContent items={[]} title="Related meditations" />
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Related Content'
