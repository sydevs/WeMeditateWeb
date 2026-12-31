import type { Meta, StoryObj } from '@storybook/react-vite'

import { Link } from '@/components/atoms/Link'
import { MATRIX_SHEET, VariantGrid } from '@/components/storybook'

const meta = {
  component: Link,
  args: { href: '/meditations', children: 'Meditations' },
} satisfies Meta<typeof Link>

export default meta

type Story = StoryObj<typeof meta>

/** A link in the site's menus and copy: it reads as the text around it, with a focus ring. */
export const Default: Story = {}

/** A link that leaves the site: a new tab, a safe `rel`, and a screen-reader note that says so. */
export const External: Story = {
  args: {
    href: 'https://wemeditate.com/meditations',
    color: 'primary',
    external: true,
    children: 'wemeditate.com',
  },
}

/** A call to action that navigates, drawn as a Button: the error page's way back home. */
export const AsButton: Story = {
  args: { href: '/', variant: 'flat', children: 'Back to Home' },
}

const colors = ['primary', 'secondary', 'neutral'] as const
const variants = ['solid', 'flat', 'bordered', 'floating', 'ghost', 'link'] as const
// A link left without a `variant` reads as text, which the sheet draws as its own column.
const looks = ['text', ...variants] as const

/** Every colour as text, and in every style of Button. */
export const Matrix: Story = {
  tags: ['!manifest'],
  parameters: MATRIX_SHEET,
  render: () => (
    <VariantGrid columns={looks} rows={colors}>
      {(color, look) => (
        <Link color={color} href="/meditations" variant={look === 'text' ? undefined : look}>
          Meditations
        </Link>
      )}
    </VariantGrid>
  ),
}
