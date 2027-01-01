import type { ReactNode } from 'react'
import { CircleAlert, CircleCheck, Info } from 'lucide-react'
import { Glyph } from '@/components/atoms/Icons'
import { tv } from '@/lib/styles/tv'

// The tints are see-through, so the text keeps the colours of the surface behind them.
const alert = tv({
  base: 'flex items-center gap-items rounded-card p-4 text-start text-small text-strong',
  variants: {
    // `icon:` reaches the `Glyph`'s own `data-icon`, so the recipe paints it: `notice` takes the
    // base's `text-strong` by inheritance.
    status: {
      success: 'bg-teal-tint-20 icon:text-brand',
      notice: 'bg-surface-soft',
      failure: 'bg-coral/20 icon:text-error',
    },
  },
})

const ICON = { success: CircleCheck, notice: Info, failure: CircleAlert }

export interface AlertProps {
  /** The bold first line. */
  title?: string
  /** The message itself. */
  description?: string
  /** What goes under the message: an editor's rich text, or the ways on from here. */
  children?: ReactNode
  /** Makes the title a heading of this level, where the alert stands in for a page or a section. */
  headingLevel?: 1 | 2
  /** What it says happened: `success` for good news, `notice` for something to know, `failure` for something that went wrong. It picks the icon and the tint, and a failure interrupts a screen reader. */
  status?: 'success' | 'notice' | 'failure'
  /** Extra classes for the box. */
  className?: string
}

/**
 * A status banner: a tinted box with an icon and a message. Use it for a failure, an empty result
 * or a confirmation that sits in the flow of a page or a form. Anything the reader can do next
 * goes in `children`, under the message. For something that was thrown use `ErrorFallback`, and
 * for one field's error use `InputField`.
 */
export function Alert({
  title,
  description,
  children,
  status = 'notice',
  headingLevel,
  className,
}: AlertProps) {
  const Title = headingLevel ? (`h${headingLevel}` as const) : 'p'

  return (
    <div className={alert({ status, className })} role={status === 'failure' ? 'alert' : 'status'}>
      <Glyph className="text-[1.25rem]" icon={ICON[status]} />
      <div className="min-w-0 flex-1">
        {title && <Title className="mb-1 text-body-strong">{title}</Title>}
        {description && <p>{description}</p>}
        {children}
      </div>
    </div>
  )
}
