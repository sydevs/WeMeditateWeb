import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { TableOfContents } from './TableOfContents'

export default {
  title: 'Molecules',
} satisfies StoryDefault

const entries = [
  { id: 'when-to-do-it', text: 'When to do it?' },
  { id: 'how-to-do-it', text: 'How to do it?' },
  { id: 'how-to-do-it--2', text: 'How to do it?' },
]

/**
 * TableOfContents — plain links to the headings of a page. Each entry carries the id of its own
 * heading, so two headings with the same words stay apart. It draws no design until the redesign
 * (#403).
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection title="Variants">
      <StorySection description="Entries only, with no title." title="Minimal" variant="subsection">
        <TableOfContents entries={entries} />
      </StorySection>

      <StorySection
        description="`title` shows above the list and names it as a navigation landmark."
        title="Maximal"
        variant="subsection"
      >
        <TableOfContents entries={entries} title="In this article" />
      </StorySection>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Table Of Contents'
