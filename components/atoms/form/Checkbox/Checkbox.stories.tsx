import type { Meta, StoryObj } from '@storybook/react-vite'

import { Checkbox } from '@/components/atoms/form/Checkbox'

const meta = {
  component: Checkbox,
  parameters: { frame: 'panel' },
  args: { children: 'Send me the monthly letter', checked: false },
} satisfies Meta<typeof Checkbox>

export default meta

type Story = StoryObj<typeof meta>

/** An authored form's yes or no: the label is part of the box's click target. */
export const Default: Story = {}

export const Disabled: Story = { args: { disabled: true, checked: true } }

/**
 * A required box left unticked when the visitor sends the form. The browser draws the box, so only
 * `aria-invalid` changes: the form's error message is what the visitor sees.
 */
export const Invalid: Story = { args: { invalid: true } }
