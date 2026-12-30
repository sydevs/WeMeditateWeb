import type { ReactNode } from 'react'
import { CircleAlert, CircleCheck, Info } from 'lucide-react'
import { Button } from '@/components/atoms/Button'
import { Glyph } from '@/components/atoms/Icons'
import { Link } from '@/components/atoms/Link'
import type { IconType } from '@/components/atoms/props'
import { tv } from '@/lib/styles/tv'

// It paints its own light fill, so it sets the surface for what sits on it.
const alert = tv({
  slots: {
    base: 'surface-light flex items-center gap-3 rounded-lg p-4 text-start text-sm',
    // Stacked links sit closer than 44px under a mouse, where one tap area would cover the next.
    action: 'text-teal-800 hover:text-teal-800 pointer-fine:before:content-none',
  },
  variants: {
    color: {
      primary: { base: 'bg-teal-50 text-teal-800' },
      neutral: { base: 'bg-gray-100 text-gray-800' },
      danger: {
        base: 'bg-error-tint text-error-dark',
        action: 'text-error-dark hover:text-error-dark',
      },
    },
  },
})

const ICON = { primary: CircleCheck, neutral: Info, danger: CircleAlert }

/** One way on from an alert: somewhere to go (`href`) or something to do (`onClick`). */
type AlertAction = {
  /** What it says. */
  label: string
  /** A glyph drawn before the label. */
  icon: IconType
} & ({ href: string } | { onClick: () => void })

export interface AlertProps {
  /** The bold first line. */
  title?: string
  /** The message itself. */
  description?: string
  /** Content under the description that is not an action, such as an editor's rich text. */
  children?: ReactNode
  /** The ways on, drawn under the content as links with an icon, most likely to help first. */
  actions?: AlertAction[]
  /** Makes the title a heading of this level, where the alert stands in for a page or a section. */
  headingLevel?: 1 | 2
  /** What it says happened: `primary` for good news, `neutral` for a notice, `danger` for a failure. It picks the icon, and a failure interrupts a screen reader. */
  color?: 'primary' | 'neutral' | 'danger'
  /** Extra classes for the box. */
  className?: string
}

/**
 * A status banner: a tinted box with an icon, a message and the ways on. Use it for a failure, an
 * empty result or a confirmation that sits in the flow of a page or a form. What the reader can do
 * next goes in `actions`, never in `children`, so every alert offers it the same way. For
 * something that was thrown use `ErrorFallback`, and for one field's error use `InputField`.
 */
export function Alert({
  title,
  description,
  children,
  actions = [],
  color = 'neutral',
  headingLevel,
  className,
}: AlertProps) {
  const slots = alert({ color })
  const Title = headingLevel ? (`h${headingLevel}` as const) : 'p'

  return (
    <div className={slots.base({ className })} role={color === 'danger' ? 'alert' : 'status'}>
      <Glyph className="text-xl" icon={ICON[color]} />
      <div className="min-w-0 flex-1">
        {title && <Title className="text-base font-semibold">{title}</Title>}
        {description && <p>{description}</p>}
        {children}
        {actions.length > 0 && (
          // The touch gap keeps one link's 44px tap area off the next.
          <div className="mt-2 flex flex-col items-start gap-1.5 pointer-coarse:mt-4 pointer-coarse:gap-7">
            {actions.map((action) =>
              'href' in action ? (
                <Link
                  key={action.label}
                  className={slots.action()}
                  href={action.href}
                  variant="link"
                >
                  <Glyph className="text-base" icon={action.icon} />
                  {action.label}
                </Link>
              ) : (
                <Button
                  key={action.label}
                  className={slots.action({ className: 'icon:text-base' })}
                  icon={action.icon}
                  variant="link"
                  onClick={action.onClick}
                >
                  {action.label}
                </Button>
              ),
            )}
          </div>
        )}
      </div>
    </div>
  )
}
