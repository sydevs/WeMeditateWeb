import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, userEvent, within } from 'storybook/test'

import { Select } from '@/components/atoms/form/Select'
import { OVERLAY_STORY } from '@/components/storybook'

const meta = {
  component: Select,
  parameters: { frame: 'panel' },
  args: {
    'aria-label': 'Topic',
    placeholder: 'Choose a topic',
    options: [
      { value: 'classes', label: 'Classes' },
      { value: 'music', label: 'Music' },
      { value: 'other', label: 'Something else' },
    ],
    value: '',
  },
} satisfies Meta<typeof Select>

export default meta

type Story = StoryObj<typeof meta>

/** An authored form's choice of one answer from a list. */
export const Default: Story = {}

export const Disabled: Story = { args: { disabled: true, value: 'music' } }

/** A required choice left unmade when the visitor sends the form. */
export const Invalid: Story = { args: { invalid: true } }

/** The listbox, which only a visitor's press opens. */
export const Open: Story = {
  parameters: { ...OVERLAY_STORY },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)

    await userEvent.click(await body.findByRole('combobox', { name: 'Topic' }))
    await expect(await body.findByRole('option', { name: 'Music' })).toBeVisible()
  },
}
