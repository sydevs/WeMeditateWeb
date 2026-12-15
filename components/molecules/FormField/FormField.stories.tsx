import type { Story, StoryDefault } from '@ladle/react'
import { FieldLabel, FormField } from './FormField'
import { Checkbox } from '@/components/atoms/form/Checkbox'
import { Input } from '@/components/atoms/form/Input'
import { Select, SelectItem } from '@/components/atoms/form/Select'
import { Textarea } from '@/components/atoms/form/Textarea'
import { StorySection, StoryWrapper } from '@/components/ladle'

export default {
  title: 'Molecules',
} satisfies StoryDefault

const topics = (
  <>
    <SelectItem value="classes">Classes</SelectItem>
    <SelectItem value="other">Something else</SelectItem>
  </>
)

/**
 * A label, a control, and its help or error. A required field is unmarked; one
 * that may be left empty says "(optional)".
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection title="Basic Examples">
      <div className="flex max-w-md flex-col gap-6">
        <FormField htmlFor="basic-name" label="Full name">
          {(control) => <Input {...control} type="text" />}
        </FormField>
        <FormField optional htmlFor="basic-topic" label="Topic">
          {(control) => (
            <Select {...control} placeholder="Select an option">
              {topics}
            </Select>
          )}
        </FormField>
        <FormField help="Tell us as much as you like." htmlFor="basic-message" label="Message">
          {(control) => <Textarea {...control} rows={4} />}
        </FormField>
        <FormField optional htmlFor="basic-letter">
          {(control) => (
            <Checkbox {...control}>
              <FieldLabel optional>Send me the monthly letter</FieldLabel>
            </Checkbox>
          )}
        </FormField>
      </div>
    </StorySection>

    <StorySection title="States">
      <div className="flex max-w-md flex-col gap-6">
        <FormField error="Email is required" htmlFor="error-email" label="Email">
          {(control) => <Input {...control} type="email" />}
        </FormField>
        <FormField error="Topic is required" htmlFor="error-topic" label="Topic">
          {(control) => (
            <Select {...control} placeholder="Select an option">
              {topics}
            </Select>
          )}
        </FormField>
        <FormField error="Message is required" htmlFor="error-message" label="Message">
          {(control) => <Textarea {...control} rows={3} />}
        </FormField>
        <FormField error="Please agree to continue" htmlFor="error-terms">
          {(control) => <Checkbox {...control}>I agree to the terms</Checkbox>}
        </FormField>
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Form Field'
