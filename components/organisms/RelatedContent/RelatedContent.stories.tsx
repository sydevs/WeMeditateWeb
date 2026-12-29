import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ResolvedCardItem } from '@/lib/content/blocks'

// Not in the organisms barrel: the app draws it through `RelatedContentLoader`, which fetches the
// items.
import { RelatedContent } from '@/components/organisms/RelatedContent/RelatedContent'

const lecture = (id: number, title: string): ResolvedCardItem => ({
  id,
  title,
  href: `/lectures/${id}`,
  thumbnailSrc: `https://picsum.photos/seed/related-lecture-${id}/800/450`,
})

const meta = {
  component: RelatedContent,
  args: {
    title: 'Related lectures',
    items: [
      lecture(1, 'Truth Has to Be Experienced'),
      lecture(2, 'The Kundalini Cleanses and Nourishes'),
      lecture(3, "Who Is This 'I'?"),
    ],
  },
  parameters: { layout: 'padded' },
} satisfies Meta<typeof RelatedContent>

export default meta

type Story = StoryObj<typeof meta>

/**
 * The list under a meditation's player. Under a lecture it is the same list, titled "Related
 * meditations" and linking to meditations.
 */
export const Default: Story = {}
