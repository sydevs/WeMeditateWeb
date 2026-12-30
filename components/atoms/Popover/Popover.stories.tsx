import type { Meta, StoryObj } from '@storybook/react-vite'

import { Clipboard, Code } from 'lucide-react'

import { Button } from '@/components/atoms/Button'
import { Popover } from '@/components/atoms/Popover'
import { OVERLAY_STORY } from '@/components/storybook'

const meta = {
  component: Popover,
  args: {
    children: (
      <>
        <Popover.Trigger>
          <Button icon={Code} size="sm" variant="ghost">
            Embed
          </Button>
        </Popover.Trigger>
        <Popover.Content align="end" aria-label="Embed this player" className="min-w-72">
          <div className="flex flex-col gap-3 p-4">
            <p className="text-sm font-medium text-gray-700">Embed this player</p>
            <Button color="primary" icon={Clipboard} size="sm">
              Copy
            </Button>
          </div>
        </Popover.Content>
      </>
    ),
  },
} satisfies Meta<typeof Popover>

export default meta

type Story = StoryObj<typeof meta>

/** A player's Embed button: it opens a panel of rich content beside the control that asked for it. */
export const Default: Story = {}

/** The panel open, as a visitor's press leaves it: focus inside, and Escape closes it. */
export const Open: Story = {
  args: { defaultOpen: true },
  parameters: { ...OVERLAY_STORY },
}
