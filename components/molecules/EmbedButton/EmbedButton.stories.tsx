import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, userEvent, within } from 'storybook/test'

import { EmbedButton } from '@/components/molecules/EmbedButton'
import { OVERLAY_STORY } from '@/components/storybook'

const meta = {
  component: EmbedButton,
  args: {
    embedPath: '/meditations/123/embed',
    title: 'Morning Meditation',
  },
} satisfies Meta<typeof EmbedButton>

export default meta

type Story = StoryObj<typeof meta>

/** The button above a meditation's player: press it for the snippet to paste into another site. */
export const Default: Story = {}

/** The popover open: the snippet in a read-only field, and Copy, which says “Copied!” on the button. */
export const Open: Story = {
  parameters: { ...OVERLAY_STORY },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)

    await userEvent.click(await within(canvasElement).findByRole('button', { name: 'Embed' }))
    await expect(await body.findByRole('textbox', { name: 'Embed code' })).toBeVisible()
  },
}
