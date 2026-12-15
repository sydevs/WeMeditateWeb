import type { Story, StoryDefault } from '@ladle/react'
import { Select, SelectItem } from './Select'
import { StorySection, StoryWrapper } from '@/components/ladle'
import { countryOptions } from '@/lib/forms/countries'

export default {
  title: 'Atoms / Form',
} satisfies StoryDefault

const topics = (
  <>
    <SelectItem value="classes">Classes</SelectItem>
    <SelectItem value="music">Music</SelectItem>
    <SelectItem value="other">Something else</SelectItem>
  </>
)

/** A Radix select on the chrome every form field shares. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection title="Basic Examples">
      <div className="flex max-w-xs flex-col gap-3">
        <Select aria-label="Topic" placeholder="Select an option">
          {topics}
        </Select>
        <Select aria-label="Topic, chosen" defaultValue="music">
          {topics}
        </Select>
      </div>
    </StorySection>

    <StorySection title="States">
      <div className="flex max-w-xs flex-col gap-3">
        <Select isInvalid aria-label="Invalid" placeholder="Select an option">
          {topics}
        </Select>
        <Select disabled aria-label="Disabled" placeholder="Select an option">
          {topics}
        </Select>
      </div>
    </StorySection>

    <StorySection inContext={true} title="Examples">
      <StorySection
        description="The list a country field shows, named in French. Typing jumps to a name."
        title="Countries"
        variant="subsection"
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
    </StorySection>
  </StoryWrapper>
)

Default.storyName = 'Select'
