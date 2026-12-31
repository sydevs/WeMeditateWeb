import type { ComponentProps, ReactNode } from 'react'
import { Tooltip } from './Tooltip'
import { Glyph, SpinnerGlyph } from '@/components/atoms/Icons'
import type { ColorRole, ControlVariant, IconType } from '@/components/atoms/props'
import { tv, type VariantProps } from '@/lib/styles/tv'

/**
 * The two looks that lead somewhere rather than act here, so each draws its glyph after the label.
 * `Link` renders its chevron from this list as well, which is what keeps the pair in one place.
 */
export const TRAILING_GLYPH: readonly ControlVariant[] = ['floating', 'link']

/**
 * The shared control surface: the colour and variant matrix, the size scale and the corners. It
 * is exported because it skins two components, `Button`'s own root and a `Link` that looks like a
 * button, so `color` and `variant` mean the same on both. The names match SahajAtlasWeb's
 * Button; the colours are this site's own.
 *
 * A control that paints its own ground names a base colour (`grey-900`), because it looks the same
 * everywhere. The rest name a job (`text-soft`), which turns white on a dark surface.
 *
 * `floating` and `link` are the design's own two actions, a white block and a line of text.
 */
export const controlSurface = tv({
  base: 'relative inline-flex cursor-pointer items-center justify-center gap-inline font-sans whitespace-nowrap transition-[color,background-color,border-color,scale] duration-200 focus-ring touch-target-overlay',
  variants: {
    color: { primary: '', coral: '', neutral: '' },
    variant: {
      solid: 'active:scale-98',
      flat: 'active:scale-98',
      /**
       * With `aria-pressed`, a choice that is on or off. It paints its own ground, so a row of
       * them reads as chips over a wash; `surface-main` is see-through on a dark surface.
       */
      bordered:
        'border bg-surface-main active:scale-98 aria-pressed:border-brand aria-pressed:bg-teal-tint-20 aria-pressed:text-strong',
      /** The design's main action: white, and lifted off the page or picture behind it. */
      floating:
        'border border-grey-300 bg-white text-grey-800 shadow-tile transition-[box-shadow,scale] hover:shadow-button active:scale-98',
      /** No fill until hovered, for a control in a row of them. */
      ghost: 'bg-transparent',
      /** Text that reads as a link. */
      link: 'bg-transparent hover:underline icon:text-[1rem]',
    },
    // `touch-target-overlay` gives a short or narrow button its 44px, but two
    // overlays that meet take each other's clicks, so a labelled button is
    // also drawn at 44px on a touch screen.
    size: {
      sm: 'h-8 px-3 text-small-strong pointer-coarse:h-11',
      md: 'h-10 px-inset-control text-body-strong pointer-coarse:h-11',
      lg: 'h-14 px-6 text-body-strong',
    },
    radius: { sm: 'rounded-control', full: 'rounded-full' },
    // It draws no text, so its weight must not download a font file.
    iconOnly: { true: 'shrink-0 px-0 font-regular', false: '' },
  },
  compoundVariants: [
    { variant: [...TRAILING_GLYPH], class: 'icon:order-last' },
    {
      color: 'primary',
      variant: 'solid',
      class: 'bg-surface-brand text-on-dark hover:bg-teal/90',
    },
    {
      color: 'coral',
      variant: 'solid',
      class: 'bg-coral text-grey-1000 hover:bg-coral/80',
    },
    {
      color: 'neutral',
      variant: 'solid',
      class: 'bg-surface-inverse text-on-dark hover:bg-grey-900',
    },
    {
      color: 'primary',
      variant: 'flat',
      class: 'bg-teal-tint-20 text-brand hover:bg-teal/10',
    },
    {
      color: 'coral',
      variant: 'flat',
      class: 'bg-coral/20 text-strong hover:bg-coral/30',
    },
    {
      color: 'neutral',
      variant: 'flat',
      class: 'bg-surface-soft text-strong hover:bg-surface-track',
    },
    // On a floating control the colour tints the glyph, and the label stays grey.
    { color: 'primary', variant: 'floating', class: 'icon:text-teal' },
    { color: 'coral', variant: 'floating', class: 'icon:text-coral' },
    { variant: 'floating', iconOnly: false, class: 'gap-4 icon:text-[1rem]' },
    {
      color: 'primary',
      variant: ['bordered', 'ghost', 'link'],
      class: 'border-current text-brand hover:text-strong',
    },
    {
      color: 'coral',
      variant: ['bordered', 'ghost', 'link'],
      class: 'border-current text-error hover:text-strong',
    },
    {
      color: 'neutral',
      variant: ['bordered', 'ghost', 'link'],
      class: 'border-control text-soft hover:text-strong',
    },
    { variant: ['bordered', 'ghost'], class: 'hover:bg-surface-soft' },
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
    { iconOnly: true, size: 'lg', class: 'size-12' },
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
  /** Its corners: the design's own for a control, or fully round. */
  radius?: ButtonVariants['radius']
}

/** Content: a label with an optional glyph beside it, or the glyph alone with the label as its hint. */
type ButtonContent =
  | {
      /** The label. */
      children: ReactNode
      /** A glyph beside the label, at the size that goes with `size`. */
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
// `icon:text-[1rem]` on the control's `className`.
const GLYPH_SIZE = { sm: 'text-[1rem]', md: 'text-[1.25rem]', lg: 'text-[1.5rem]' } as const
// Beside a label the spinner is a step smaller than the button; alone, it fills the glyph's place.
const SPINNER_SIZE = {
  labelled: { sm: 'text-[1rem]', md: 'text-[1rem]', lg: 'text-[1.5rem]' },
  only: { sm: 'text-[1rem]', md: 'text-[1.5rem]', lg: 'text-[2rem]' },
} as const

/**
 * The site's one control, a `<button>`: it runs an action. `floating` is a page's main action and
 * `link` the quieter one beside it. `solid` sends a form, `bordered` with `aria-pressed` is a
 * choice, `ghost` sits in a row of controls. For anything that navigates, use `Link`, which takes the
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
  // The design draws its main action at one size, so `floating` picks it rather than let the
  // recipe override whatever a caller passed.
  const drawn = variant === 'floating' && !iconOnly ? 'lg' : size

  // Alone, the glyph is named by the label it does not draw. The cast restores what destructuring
  // a union drops: on the `iconOnly` arm the label is a string, so the name is never missing.
  const name = iconOnly ? (children as string) : undefined
  const glyph = loading ? (
    <Glyph className={SPINNER_SIZE[iconOnly ? 'only' : 'labelled'][drawn]} icon={SpinnerGlyph} />
  ) : (
    icon && <Glyph className={GLYPH_SIZE[drawn]} icon={icon} />
  )

  const control = (
    <button
      aria-busy={loading || undefined}
      aria-label={name}
      className={button({ color, variant, size: drawn, radius, iconOnly, className })}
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
