import type { Meta, StoryObj } from '@storybook/react-vite'

import { TableOfContents } from '@/components/molecules/TableOfContents'

const meta = {
  component: TableOfContents,
  parameters: { frame: 'panel' },
  args: {
    title: 'In this article',
    entries: [
      { id: 'when-to-do-it', text: 'When to do it?' },
      { id: 'how-to-do-it', text: 'How to do it?' },
      { id: 'how-to-do-it--2', text: 'How to do it?' },
    ],
  },
} satisfies Meta<typeof TableOfContents>

export default meta

type Story = StoryObj<typeof meta>

/**
 * The headings of a long page as links, above its text. Each entry carries the id of its own
 * heading, so two headings with the same words stay apart.
 */
export const Default: Story = {}
