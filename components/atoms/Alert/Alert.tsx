import type { ReactNode } from 'react'
import { CircleAlert, CircleCheck, Info } from 'lucide-react'
import { Glyph } from '@/components/atoms/Icons'
import { tv } from '@/lib/styles/tv'

// It paints its own light fill, so it sets the surface for what sits on it.
const alert = tv({
  base: 'surface-light flex items-center gap-3 rounded-lg p-4 text-start text-sm',
  variants: {
    color: {
      primary: 'bg-teal-50 text-teal-800',
      neutral: 'bg-gray-100 text-gray-800',
      danger: 'bg-error-tint text-error-dark',
    },
  },
})

const ICON = { primary: CircleCheck, neutral: Info, danger: CircleAlert }

export interface AlertProps {
  /** The bold first line. */
  title?: string
  /** The message itself. */
  description?: string
  /** What goes under the message: an editor's rich text, or the ways on from here. */
  children?: ReactNode
  /** Makes the title a heading of this level, where the alert stands in for a page or a section. */
  headingLevel?: 1 | 2
  /** What it says happened: `primary` for good news, `neutral` for a notice, `danger` for a failure. It picks the icon, and a failure interrupts a screen reader. */
  color?: 'primary' | 'neutral' | 'danger'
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
  color = 'neutral',
  headingLevel,
  className,
}: AlertProps) {
  const Title = headingLevel ? (`h${headingLevel}` as const) : 'p'

  return (
    <div className={alert({ color, className })} role={color === 'danger' ? 'alert' : 'status'}>
      <Glyph className="text-xl" icon={ICON[color]} />
      <div className="min-w-0 flex-1">
        {title && <Title className="text-base font-semibold">{title}</Title>}
        {description && <p>{description}</p>}
        {children}
      </div>
    </div>
  )
}
