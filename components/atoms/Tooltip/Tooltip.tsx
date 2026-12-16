import type { ReactElement, ReactNode } from 'react'
import * as RadixTooltip from '@radix-ui/react-tooltip'

export interface TooltipProps {
  /** The short text shown on hover or keyboard focus. It describes the control. */
  label: ReactNode
  /** The one control it describes, which must pass its props and ref on. */
  children: ReactElement
}

/**
 * A short hint on a control. It adds a description, never the name: an
 * icon-only control still needs its own `aria-label`.
 *
 * @example
 * <Tooltip label="Change background music track">
 *   <Button isIconOnly aria-label="Shuffle music track"><Repeat /></Button>
 * </Tooltip>
 */
export function Tooltip({ label, children }: TooltipProps) {
  return (
    <RadixTooltip.Provider delayDuration={200}>
      <RadixTooltip.Root>
        <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
        <RadixTooltip.Portal>
          <RadixTooltip.Content
            className="z-50 max-w-xs rounded-md bg-gray-900 px-2.5 py-1.5 text-xs font-medium text-white shadow-lg"
            collisionPadding={8}
            sideOffset={6}
          >
            {label}
          </RadixTooltip.Content>
        </RadixTooltip.Portal>
      </RadixTooltip.Root>
    </RadixTooltip.Provider>
  )
}
