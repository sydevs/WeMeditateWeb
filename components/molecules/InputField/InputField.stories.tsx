import type { Meta, StoryObj } from '@storybook/react-vite'

import { Checkbox } from '@/components/atoms/form/Checkbox'
import { Input } from '@/components/atoms/form/Input'
import { Select } from '@/components/atoms/form/Select'
import { InputField } from '@/components/molecules/InputField'

const meta = {
  component: InputField,
  parameters: { frame: 'panel' },
  args: { label: 'Your name', required: true, children: <Input /> },
} satisfies Meta<typeof InputField>

export default meta

type Story = StoryObj<typeof meta>

/** A text question the form needs answered: a label over the input, and no marker. */
export const Default: Story = {}

/** A question that may be skipped says “(optional)” after its label. */
export const Optional: Story = { args: { required: false } }

/** A field that failed its check on submit: the input is marked invalid and the error names why. */
export const Invalid: Story = { args: { error: 'Your name is required' } }

/** A choice from a list: the label sits over the dropdown, which reads its id and state from the field. */
export const WithSelect: Story = {
  args: {
    label: 'Topic',
    children: (
      <Select
        options={[
          { value: 'classes', label: 'Classes' },
          { value: 'music', label: 'Music' },
          { value: 'other', label: 'Something else' },
        ]}
        placeholder="Select an option"
      />
    ),
  },
}

/**
 * A yes or no that names itself: the field draws no label, so the checkbox's own carries the
 * “(optional)” mark.
 */
export const WithCheckbox: Story = {
  args: {
    label: undefined,
    required: false,
    children: <Checkbox>Keep me informed about new classes</Checkbox>,
  },
}
