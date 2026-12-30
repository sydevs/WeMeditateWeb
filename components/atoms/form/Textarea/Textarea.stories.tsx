import type { Meta, StoryObj } from '@storybook/react-vite'

import { Textarea } from '@/components/atoms/form/Textarea'

// Inside an `InputField` the field's label names the textarea; on its own the atom takes its name
// from the caller, and the accessibility check reads these pages.
const meta = {
  component: Textarea,
  parameters: { frame: 'panel' },
  args: { 'aria-label': 'Your message', placeholder: 'Your message', rows: 4 },
} satisfies Meta<typeof Textarea>

export default meta

type Story = StoryObj<typeof meta>

/** An authored form's long answer, such as a message, four lines tall. */
export const Default: Story = {}

export const Disabled: Story = {
  args: { disabled: true, defaultValue: 'Thank you for the class.' },
}

/** A required field left empty when the visitor sends the form. */
export const Invalid: Story = { args: { invalid: true } }
