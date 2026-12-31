import type { ReactElement, ReactNode } from 'react'
import * as RadixPopover from '@radix-ui/react-popover'
import { tv } from '@/lib/styles/tv'

const surface = tv({ base: 'z-50 rounded-panel border border-soft bg-surface-main shadow-button' })

interface PopoverContentProps {
  /** The side of the trigger to open on. It flips when there is no room. */
  side?: RadixPopover.PopoverContentProps['side']
  /** Which edge of the trigger the panel lines up with. */
  align?: RadixPopover.PopoverContentProps['align']
  children: ReactNode
  /** Names the panel, which is a non-modal `dialog`. */
  'aria-label': string
  className?: string
}

function PopoverContent({ className, children, ...props }: PopoverContentProps) {
  return (
    <RadixPopover.Portal>
      <RadixPopover.Content
        className={surface({ className })}
        collisionPadding={8}
        sideOffset={8}
        {...props}
      >
        {children}
      </RadixPopover.Content>
    </RadixPopover.Portal>
  )
}

/** Wires the one control it is given. The control must pass its props and ref on. */
function PopoverTrigger({ children }: { children: ReactElement }) {
  return <RadixPopover.Trigger asChild>{children}</RadixPopover.Trigger>
}

/**
 * A panel of rich content opened from a control.
 *
 * @example
 * <Popover>
 *   <Popover.Trigger>
 *     <Button>Embed</Button>
 *   </Popover.Trigger>
 *   <Popover.Content aria-label="Embed this player">…</Popover.Content>
 * </Popover>
 */
export const Popover = Object.assign(RadixPopover.Root, {
  Trigger: PopoverTrigger,
  Content: PopoverContent,
})
