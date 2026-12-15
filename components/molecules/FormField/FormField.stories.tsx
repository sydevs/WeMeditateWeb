import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { FieldLabel, FormField } from './FormField'

import { Checkbox, Input, Select, SelectItem, Textarea } from '@/components/atoms'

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
 * FormField — the shell every form shares: a label over the control, and help text under it that an
 * error replaces while it shows.
 */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="The control is a function, which receives its id and its wiring to the help and the error."
      title="Variants"
    >
      <StorySection title="Minimal" variant="subsection">
        <div className="max-w-sm">
          <FormField htmlFor="ff-name" label="Your name">
            {(control) => <Input {...control} />}
          </FormField>
        </div>
      </StorySection>
      <StorySection title="Maximal" variant="subsection">
        <div className="max-w-sm">
          <FormField
            optional
            help="Only if you'd like a reply."
            htmlFor="ff-email"
            label="Email address"
          >
            {(control) => <Input {...control} type="email" />}
          </FormField>
        </div>
      </StorySection>
    </StorySection>

    <StorySection
      description="Every field is needed unless it says otherwise: a needed field carries no marker, and one that may be left empty says “(optional)” after its label."
      title="Needed or optional"
    >
      <div className="flex max-w-sm flex-col gap-4">
        <FormField htmlFor="ff-need-name" label="Your name">
          {(control) => <Input {...control} />}
        </FormField>
        <FormField optional htmlFor="ff-need-question" label="Your question">
          {(control) => <Textarea {...control} rows={2} />}
        </FormField>
      </div>
    </StorySection>

    <StorySection
      description="Every control a form uses, each in its field. A checkbox carries its own label."
      title="Form atoms"
    >
      <div className="flex max-w-sm flex-col gap-5">
        <FormField htmlFor="kit-text" label="Text — Input">
          {(control) => <Input {...control} />}
        </FormField>
        <FormField htmlFor="kit-long" label="Long text — Textarea">
          {(control) => <Textarea {...control} rows={2} />}
        </FormField>
        <FormField htmlFor="kit-select" label="A list to pick from — Select">
          {(control) => (
            <Select {...control} placeholder="Choose one">
              {topics}
            </Select>
          )}
        </FormField>
        <FormField optional htmlFor="kit-check">
          {(control) => (
            <Checkbox {...control}>
              <FieldLabel optional>Yes or no — Checkbox</FieldLabel>
            </Checkbox>
          )}
        </FormField>
      </div>
    </StorySection>

    <StorySection
      description="An error replaces the help text while it shows, and marks its control invalid."
      title="States"
    >
      <div className="flex max-w-sm flex-col gap-5">
        <FormField
          error="Enter a valid email address."
          help="We send the joining details here."
          htmlFor="ff-error-email"
          label="Email address"
        >
          {(control) => <Input {...control} defaultValue="anna@" type="email" />}
        </FormField>
        <FormField error="Write a message." htmlFor="ff-error-message" label="Message">
          {(control) => <Textarea {...control} rows={2} />}
        </FormField>
        <FormField error="Choose a topic." htmlFor="ff-error-topic" label="Topic">
          {(control) => (
            <Select {...control} placeholder="Choose one">
              {topics}
            </Select>
          )}
        </FormField>
        <FormField error="Please agree to continue." htmlFor="ff-error-terms">
          {(control) => <Checkbox {...control}>I agree to the terms</Checkbox>}
        </FormField>
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Form Field'
