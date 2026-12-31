import type { ComponentProps, ReactNode } from 'react'
import { Tooltip } from './Tooltip'
import { Glyph, SpinnerGlyph } from '@/components/atoms/Icons'
import type { ColorRole, ControlVariant, IconType } from '@/components/atoms/props'
import { tv, type VariantProps } from '@/lib/styles/tv'

/**
 * The shared control surface: the colour and variant matrix, the size scale and the corners. It
 * is exported because it skins two components, `Button`'s own root and a `Link` that looks like a
 * button, so `color` and `variant` mean the same on both. The names match SahajAtlasWeb's
 * Button; the colours are this site's own.
 *
 * A filled colour names its scale step, because it looks the same on every
 * background. The rest use surface tokens, so they lighten on a dark one.
 */
export const controlSurface = tv({
  base: 'relative inline-flex cursor-pointer items-center justify-center gap-2 font-sans font-medium whitespace-nowrap transition-colors duration-200 focus-ring touch-target-overlay',
  variants: {
    color: { primary: '', secondary: '', neutral: '' },
    variant: {
      solid: '',
      flat: '',
      bordered: 'border bg-transparent',
      /** A control lifted off whatever moves behind it. */
      floating: 'border bg-white shadow-lg',
      /** No fill until hovered, for a control in a row of them. */
      ghost: 'bg-transparent',
      /** Text that reads as a link. */
      link: 'bg-transparent hover:underline',
    },
    // `touch-target-overlay` gives a short or narrow button its 44px, but two
    // overlays that meet take each other's clicks, so a labelled button is
    // also drawn at 44px on a touch screen.
    size: {
      sm: 'h-8 px-3 text-sm pointer-coarse:h-11',
      md: 'h-10 px-4 text-sm pointer-coarse:h-11',
      lg: 'h-12 px-6 text-base',
    },
    radius: { sm: 'rounded-lg', full: 'rounded-full' },
    iconOnly: { true: 'shrink-0 px-0', false: '' },
  },
  compoundVariants: [
    {
      color: 'primary',
      variant: ['solid', 'floating'],
      class: 'border-transparent bg-teal-600 text-white hover:bg-teal-700 active:bg-teal-800',
    },
    {
      color: 'secondary',
      variant: 'solid',
      class: 'bg-coral-600 text-white hover:bg-coral-800 active:bg-coral-800',
    },
    {
      color: 'neutral',
      variant: 'solid',
      class: 'bg-gray-800 text-white hover:bg-gray-700',
    },
    {
      color: 'primary',
      variant: 'flat',
      class: 'bg-teal-100 text-teal-800 hover:bg-teal-200 active:bg-teal-200',
    },
    {
      color: 'secondary',
      variant: 'flat',
      class: 'bg-coral-100 text-coral-800 hover:bg-coral-300 active:bg-coral-300',
    },
    {
      color: 'neutral',
      variant: 'flat',
      class: 'bg-gray-100 text-gray-800 hover:bg-gray-200 active:bg-gray-200',
    },
    {
      color: 'secondary',
      variant: 'floating',
      class: 'border-coral-300 text-coral-800 hover:bg-coral-100',
    },
    {
      color: 'neutral',
      variant: 'floating',
      class: 'border-gray-200 text-gray-700 hover:bg-gray-100',
    },
    {
      color: 'primary',
      variant: ['bordered', 'ghost', 'link'],
      class: 'border-current text-primary hover:text-primary-strong',
    },
    {
      color: 'secondary',
      variant: ['bordered', 'ghost', 'link'],
      class: 'border-current text-secondary hover:text-secondary-strong',
    },
    {
      color: 'neutral',
      variant: ['bordered', 'ghost', 'link'],
      class: 'border-line text-fg-muted hover:text-fg',
    },
    { variant: ['bordered', 'ghost'], class: 'hover:bg-tint' },
    // A text link's drawn box is its design, so the 44×44 overlay is owed to a finger only:
    // under a mouse it would cover whatever sits stacked under the link.
    {
      variant: 'link',
      class: 'h-auto px-0 pointer-coarse:h-auto pointer-fine:before:content-none',
    },
    // Media controls are laid out around the drawn square, so it keeps its
    // size on a touch screen and the overlay takes the clicks.
    { iconOnly: true, size: 'sm', class: 'w-8 pointer-coarse:h-8' },
    { iconOnly: true, size: 'md', class: 'w-10 pointer-coarse:h-10' },
    { iconOnly: true, size: 'lg', class: 'w-12' },
  ],
})

const button = tv({
  extend: controlSurface,
  base: 'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
})

type ButtonVariants = VariantProps<typeof button>

type ButtonLook = {
  /** The palette role that tints it. */
  color?: ColorRole
  /** How much surface it draws. */
  variant?: ControlVariant
  /** Its height and padding. `sm` and `md` are drawn 44px tall on a touch screen. */
  size?: ButtonVariants['size']
  /** Its corners: the shared 8px, or fully round. */
  radius?: ButtonVariants['radius']
}

/** Content: a label with an optional glyph before it, or the glyph alone with the label as its hint. */
type ButtonContent =
  | {
      /** The label. */
      children: ReactNode
      /** A glyph drawn before the label, at the size that goes with `size`. */
      icon?: IconType
      /** Draws the glyph alone. The label becomes its tooltip and its screen-reader name. */
      iconOnly?: false
    }
  // The label is the name, so a second one could only contradict the hint a sighted visitor reads.
  | { children: string; icon: IconType; iconOnly: true; 'aria-label'?: never }

export type ButtonProps = ButtonLook &
  ButtonContent & {
    /** Shows a spinner while the action it started runs. It takes the icon's place. */
    loading?: boolean
  } & Omit<ComponentProps<'button'>, 'color' | 'children'>

// The glyph's font size, which is its edge: one per `size`. A call site changes one glyph with
// `icon:text-base` on the control's `className`.
const GLYPH_SIZE = { sm: 'text-base', md: 'text-xl', lg: 'text-2xl' } as const
// Beside a label the spinner is a step smaller than the button; alone, it fills the glyph's place.
const SPINNER_SIZE = {
  labelled: { sm: 'text-base', md: 'text-base', lg: 'text-2xl' },
  only: { sm: 'text-base', md: 'text-2xl', lg: 'text-[2rem]' },
} as const

/**
 * The site's one control, a `<button>`: it runs an action. `solid` is a screen's main action,
 * `flat` and `bordered` are secondary, `ghost` sits in a row of controls, `floating` over a
 * picture, and `link` reads as text. For anything that navigates, use `Link`, which takes the
 * same looks.
 */
export function Button({
  children,
  icon,
  color = 'neutral',
  variant = 'solid',
  size = 'md',
  radius = 'sm',
  iconOnly = false,
  loading = false,
  disabled,
  type = 'button',
  className,
  ...props
}: ButtonProps) {
  // Alone, the glyph is named by the label it does not draw. The cast restores what destructuring
  // a union drops: on the `iconOnly` arm the label is a string, so the name is never missing.
  const name = iconOnly ? (children as string) : undefined
  const glyph = loading ? (
    <Glyph className={SPINNER_SIZE[iconOnly ? 'only' : 'labelled'][size]} icon={SpinnerGlyph} />
  ) : (
    icon && <Glyph className={GLYPH_SIZE[size]} icon={icon} />
  )

  const control = (
    <button
      aria-busy={loading || undefined}
      aria-label={name}
      className={button({ color, variant, size, radius, iconOnly, className })}
      disabled={disabled || loading}
      type={type}
      {...props}
    >
      {glyph}
      {iconOnly ? null : children}
    </button>
  )

  return name ? <Tooltip text={name}>{control}</Tooltip> : control
}
