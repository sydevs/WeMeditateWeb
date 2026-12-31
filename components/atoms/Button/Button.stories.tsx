import type { Meta, StoryObj } from '@storybook/react-vite'

import { Code, Play } from 'lucide-react'
import { userEvent, within } from 'storybook/test'

import { Button } from '@/components/atoms/Button'
import { MATRIX_SHEET, VariantGrid } from '@/components/storybook'

const meta = {
  component: Button,
  args: { children: 'Submit', color: 'primary' },
} satisfies Meta<typeof Button>

export default meta

type Story = StoryObj<typeof meta>

/** A form's one main action. */
export const Default: Story = {}

/** A player's transport control: the glyph alone, in a circle. Its label is its name. */
export const IconOnly: Story = {
  args: { children: 'Play', icon: Play, iconOnly: true, radius: 'full' },
}

/** The hint a mouse hover or a keyboard focus opens on a glyph-only button, never a touch tap. */
export const Hint: Story = {
  args: { children: 'Play', icon: Play, iconOnly: true, radius: 'full' },
  decorators: [
    (Story) => (
      <div className="py-12">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    await userEvent.hover(within(canvasElement).getByRole('button', { name: 'Play' }))
    await within(canvasElement.ownerDocument.body).findByRole('tooltip')
  },
}

/** While a form sends: the label stays, so the button keeps its width, and it takes no press. */
export const Loading: Story = { args: { loading: true } }

/** A quiet action beside the content it acts on, with a glyph before its label: a player's Embed. */
export const Quiet: Story = {
  args: { children: 'Embed', color: 'neutral', icon: Code, size: 'sm', variant: 'ghost' },
}

const colors = ['primary', 'secondary', 'neutral'] as const
const variants = ['solid', 'flat', 'bordered', 'floating', 'ghost', 'link'] as const
// A glyph alone is no link: the circles leave that one out.
const iconVariants = variants.filter((variant) => variant !== 'link')

/** Every colour in every style, as text and as a glyph. */
export const Matrix: Story = {
  tags: ['!manifest'],
  parameters: MATRIX_SHEET,
  render: () => (
    <div className="flex flex-col gap-8">
      <VariantGrid columns={variants} rows={colors}>
        {(color, variant) => (
          <Button color={color} variant={variant}>
            Button
          </Button>
        )}
      </VariantGrid>

      <VariantGrid columns={iconVariants} rows={colors}>
        {(color, variant) => (
          <Button
            iconOnly
            color={color}
            icon={Play}
            radius="full"
            variant={variant}
          >{`${color} ${variant}`}</Button>
        )}
      </VariantGrid>
    </div>
  ),
}
