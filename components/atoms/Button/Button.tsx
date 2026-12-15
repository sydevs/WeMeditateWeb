import type { ComponentProps, ReactNode } from 'react'
import { tv, type VariantProps } from '@/lib/styles/tv'
import { Link, type LinkProps } from '@/components/atoms/Link'
import { Spinner } from '@/components/atoms/Spinner/Spinner'

/**
 * The `variant`, `color`, `size`, `radius` and `isIconOnly` names match
 * SahajAtlasWeb's Button; the colours are this site's own.
 *
 * A filled colour names its scale step, because it looks the same on every
 * background. The rest use surface tokens, so they lighten on a dark one.
 */
const button = tv({
  base: 'relative inline-flex cursor-pointer items-center justify-center gap-2 font-sans font-medium whitespace-nowrap transition-colors duration-200 focus-ring touch-target-overlay disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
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
    isIconOnly: { true: 'shrink-0 px-0', false: '' },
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
      class: 'bg-coral-600 text-white hover:bg-coral-700 active:bg-coral-800',
    },
    {
      color: 'neutral',
      variant: 'solid',
      class: 'bg-gray-800 text-white hover:bg-gray-900',
    },
    {
      color: 'primary',
      variant: 'flat',
      class: 'bg-teal-100 text-teal-800 hover:bg-teal-200 active:bg-teal-200',
    },
    {
      color: 'secondary',
      variant: 'flat',
      class: 'bg-coral-100 text-coral-800 hover:bg-coral-200 active:bg-coral-200',
    },
    {
      color: 'neutral',
      variant: 'flat',
      class: 'bg-gray-100 text-gray-800 hover:bg-gray-200 active:bg-gray-200',
    },
    {
      color: 'secondary',
      variant: 'floating',
      class: 'border-coral-300 text-coral-700 hover:bg-coral-50',
    },
    {
      color: 'neutral',
      variant: 'floating',
      class: 'border-gray-200 text-gray-700 hover:bg-gray-50',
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
    { variant: 'link', class: 'h-auto px-0 pointer-coarse:h-auto' },
    // Media controls are laid out around the drawn square, so it keeps its
    // size on a touch screen and the overlay takes the clicks.
    { isIconOnly: true, size: 'sm', class: 'w-8 pointer-coarse:h-8' },
    { isIconOnly: true, size: 'md', class: 'w-10 pointer-coarse:h-10' },
    { isIconOnly: true, size: 'lg', class: 'w-12' },
  ],
  defaultVariants: {
    color: 'neutral',
    variant: 'solid',
    size: 'md',
    radius: 'sm',
    isIconOnly: false,
  },
})

type ButtonOwnProps = VariantProps<typeof button> & {
  /** Disables the button and shows a spinner, in place of an icon-only button's glyph. */
  isLoading?: boolean
  /** The label and any icons, in order. An icon-only button also needs an `aria-label`. */
  children?: ReactNode
  className?: string
}

/**
 * A button is a `<button>` until it is given an href, and then it is whatever
 * `Link` is — `locale`, `external`, `target` and `rel` included, with no prop
 * of its own restating one. A link has no disabled state, so `disabled` beside
 * an href is a type error rather than a prop that does nothing.
 */
export type ButtonProps =
  | (ButtonOwnProps & Omit<ComponentProps<'button'>, 'color'> & { href?: never })
  | (ButtonOwnProps &
      Omit<LinkProps, 'color' | 'size' | 'variant' | 'type'> & { disabled?: never; type?: never })

/** Beside a label the spinner is a step smaller than the button; alone, it fills the glyph's place. */
const SPINNER_BESIDE_LABEL = { sm: 'sm', md: 'sm', lg: 'md' } as const

/**
 * @example
 * <Button color="primary" type="submit">Send</Button>
 * <Button href="/meditations" variant="bordered">All meditations</Button>
 * <Button isIconOnly aria-label="Play" radius="full" variant="ghost">
 *   <PlayIcon className="size-5" />
 * </Button>
 */
export function Button({
  color,
  variant,
  size = 'md',
  radius,
  isIconOnly,
  isLoading = false,
  className,
  children,
  ...props
}: ButtonProps) {
  const classes = button({ color, variant, size, radius, isIconOnly, className })
  const content = (
    <>
      {isLoading && <Spinner decorative size={isIconOnly ? size : SPINNER_BESIDE_LABEL[size]} />}
      {isLoading && isIconOnly ? null : children}
    </>
  )

  if (props.href !== undefined) {
    return (
      <Link aria-busy={isLoading || undefined} className={classes} variant="unstyled" {...props}>
        {content}
      </Link>
    )
  }

  const { disabled, type = 'button', ...buttonProps } = props

  return (
    <button
      aria-busy={isLoading || undefined}
      className={classes}
      disabled={disabled || isLoading}
      type={type}
      {...buttonProps}
    >
      {content}
    </button>
  )
}
