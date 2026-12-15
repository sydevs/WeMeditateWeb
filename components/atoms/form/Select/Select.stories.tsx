import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { Select, SelectItem } from './Select'

import { countryOptions } from '@/lib/forms/countries'

export default {
  title: 'Atoms / Inputs',
} satisfies StoryDefault

const topics = (
  <>
    <SelectItem value="classes">Classes</SelectItem>
    <SelectItem value="music">Music</SelectItem>
    <SelectItem value="other">Something else</SelectItem>
  </>
)

/** Select — a Radix select on the chrome every form field shares. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="With no value the placeholder shows; with one, its label does."
      title="Default"
    >
      <div className="flex max-w-xs flex-col gap-3">
        <Select aria-label="Topic" placeholder="Choose a topic">
          {topics}
        </Select>
        <Select aria-label="Topic, chosen" defaultValue="music">
          {topics}
        </Select>
      </div>
    </StorySection>

    <StorySection
      description="`isInvalid` swaps to the error border and sets aria-invalid (pair it with an aria-describedby error message). `disabled` dims the trigger and blocks it."
      title="States"
    >
      <div className="flex max-w-xs flex-col gap-3">
        <Select isInvalid aria-label="Invalid" placeholder="Choose a topic">
          {topics}
        </Select>
        <Select disabled aria-label="Disabled" placeholder="Choose a topic">
          {topics}
        </Select>
      </div>
    </StorySection>

    <StorySection
      description="The list a country field shows, named in French. Typing jumps to a name."
      inContext={true}
      title="Examples"
    >
      <div className="max-w-xs">
        <Select aria-label="Pays" placeholder="Choisissez un pays">
          {countryOptions('fr').map(({ value, label }) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </Select>
      </div>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Select'
