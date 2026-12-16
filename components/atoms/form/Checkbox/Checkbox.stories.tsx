import type { Story, StoryDefault } from '@ladle/react'

import {
  StoryWrapper,
  StorySection,
  StoryGrid,
  StoryGridHeader,
  StoryGridHeaderRow,
  StoryGridHeaderCell,
  StoryGridBody,
  StoryGridRow,
  StoryGridCell,
} from '@/components/ladle'

import { Checkbox } from './Checkbox'

export default {
  title: 'Atoms / Inputs',
} satisfies StoryDefault

const rows = [
  { label: 'enabled', props: {} },
  { label: 'invalid', props: { isInvalid: true } },
  { label: 'disabled', props: { disabled: true } },
]

/** Checkbox — a native checkbox whose children are its label. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection
      description="The label is part of the click target. With no children, the caller passes an `aria-label`."
      title="With label"
    >
      <Checkbox>Send me the monthly letter</Checkbox>
    </StorySection>

    <StorySection
      description="The browser draws the box, so `isInvalid` only sets aria-invalid: the error message beside it is what a visitor sees."
      title="States"
    >
      <StoryGrid>
        <StoryGridHeader>
          <StoryGridHeaderRow>
            <StoryGridHeaderCell />
            <StoryGridHeaderCell>Unchecked</StoryGridHeaderCell>
            <StoryGridHeaderCell>Checked</StoryGridHeaderCell>
          </StoryGridHeaderRow>
        </StoryGridHeader>
        <StoryGridBody>
          {rows.map(({ label, props }) => (
            <StoryGridRow key={label}>
              <StoryGridCell isLabel>{label}</StoryGridCell>
              <StoryGridCell>
                <Checkbox aria-label={`${label}, unchecked`} {...props} />
              </StoryGridCell>
              <StoryGridCell>
                <Checkbox defaultChecked aria-label={`${label}, checked`} {...props} />
              </StoryGridCell>
            </StoryGridRow>
          ))}
        </StoryGridBody>
      </StoryGrid>
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Checkbox'
