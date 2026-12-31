import type { Meta, StoryObj } from '@storybook/react-vite'

import { Input } from '@/components/atoms/form/Input'

// Inside an `InputField` the field's label names the input; on its own the atom takes its name
// from the caller, and the accessibility check reads these pages.
const meta = {
  component: Input,
  parameters: { frame: 'panel' },
  args: { 'aria-label': 'Email address', placeholder: 'Email address', type: 'email' },
} satisfies Meta<typeof Input>

export default meta

type Story = StoryObj<typeof meta>

/** An authored form's one-line answer, such as an email address. */
export const Default: Story = {}

export const Disabled: Story = { args: { disabled: true, defaultValue: 'anna@example.org' } }

/** A required field left empty when the visitor sends the form. */
export const Invalid: Story = { args: { invalid: true } }
