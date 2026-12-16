import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { SkipLink } from './SkipLink'

export default {
  title: 'Atoms',
} satisfies StoryDefault

/**
 * SkipLink — the first tab stop on every page, jumping past the menus to the content. It renders
 * nothing visible until it takes focus.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="Click the site header, then press Tab. The link appears at the top left of the window."
      title="Default"
    >
      <div className="rounded-lg border border-gray-200">
        <div className="border-b border-gray-200 p-4 text-sm text-gray-700">Site header</div>
        <SkipLink />
        <div className="p-4" id="main-content" tabIndex={-1}>
          Page content
        </div>
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Skip Link'
