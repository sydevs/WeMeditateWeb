import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, userEvent, within } from 'storybook/test'

import { SkipLink } from '@/components/atoms/SkipLink'
import { enT } from '@/lib/i18n/i18n'

const meta = {
  component: SkipLink,
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof SkipLink>

export default meta

type Story = StoryObj<typeof meta>

/** The first link on every page. It is hidden until a keyboard visitor tabs to it: see `Focused`. */
export const Default: Story = {}

/** What the first Tab shows a keyboard visitor: the link, drawn over the top left of the page. */
export const Focused: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.tab()

    const link = within(canvasElement).getByRole('link', {
      name: enT('common.general.skip_to_main'),
    })

    await expect(link).toHaveFocus()
    await expect(link).toBeVisible()
  },
}
