import { tv } from '@/lib/styles/tv'

/**
 * The box every text-like field draws, so inputs stacked in one form match.
 * Focus shows on the border, which is why this carries no `focus-ring`.
 */
export const fieldChrome = tv({
  base: 'w-full border bg-white px-3 py-3 text-base text-gray-900 transition-colors duration-200 placeholder:text-gray-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60',
  variants: {
    isInvalid: {
      true: 'border-error text-error hover:border-error-dark focus:border-error',
      false: 'border-gray-300 hover:border-gray-400 focus:border-teal-500',
    },
    trigger: { true: 'inline-flex cursor-pointer items-center justify-between gap-2 text-left' },
    multiline: { true: 'resize-y' },
  },
  defaultVariants: { isInvalid: false },
})
