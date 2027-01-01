import { type ComponentProps, type FocusEvent, type ReactElement, useEffect } from 'react'
import { Slot } from '@radix-ui/react-slot'
import * as RadixTooltip from '@radix-ui/react-tooltip'

let lastInputWasKey = false
let mounted = 0

const keyDown = () => (lastInputWasKey = true)
const pointerDown = () => (lastInputWasKey = false)

// Page-wide listeners, so they leave with the last tooltip that needs them.
function trackInput() {
  if (mounted++ === 0) {
    document.addEventListener('keydown', keyDown, true)
    document.addEventListener('pointerdown', pointerDown, true)
  }

  return () => {
    if (--mounted === 0) {
      document.removeEventListener('keydown', keyDown, true)
      document.removeEventListener('pointerdown', pointerDown, true)
    }
  }
}

// ⚠ Radix opens a tooltip on ANY focus that did not follow a pointer press, and a popover that
// closes hands focus back to its trigger that way, which Chrome calls `:focus-visible` even after
// a mouse click. So a focus opens it only when the last input was a key. Radix skips its own
// handler when ours calls `preventDefault`.
function guardFocus(event: FocusEvent<HTMLElement>) {
  if (!(lastInputWasKey && event.target.matches(':focus-visible'))) event.preventDefault()
}

// The hint is the control's name already. Radix also links it as the description while it shows,
// and a screen reader then says the name twice, so the trigger's props pass through without it.
function Undescribed(props: ComponentProps<typeof Slot>) {
  return <Slot {...props} aria-describedby={undefined} />
}

type TooltipProps = {
  /** The hint, as one short line of text. */
  text: string
  /** The one control it labels, which must take a ref and event props. */
  children: ReactElement
}

/**
 * The hint an `iconOnly` Button shows on mouse hover and keyboard focus, never on a touch tap,
 * where a hint that opened first would read as the control not answering. Radix places it above
 * the control, or wherever it fits.
 */
export function Tooltip({ text, children }: TooltipProps) {
  useEffect(trackInput, [])

  return (
    <RadixTooltip.Provider delayDuration={200}>
      <RadixTooltip.Root>
        <RadixTooltip.Trigger asChild onFocus={guardFocus}>
          <Undescribed>{children}</Undescribed>
        </RadixTooltip.Trigger>
        <RadixTooltip.Portal>
          <RadixTooltip.Content
            className="pointer-events-none z-50 max-w-xs rounded-control bg-surface-inverse px-2.5 py-1.5 text-caption-strong text-on-dark shadow-button"
            collisionPadding={8}
            sideOffset={6}
          >
            {text}
          </RadixTooltip.Content>
        </RadixTooltip.Portal>
      </RadixTooltip.Root>
    </RadixTooltip.Provider>
  )
}
