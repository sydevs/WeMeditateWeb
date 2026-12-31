import { tv } from '@/lib/styles/tv'

/**
 * The box every text-like field draws, so inputs stacked in one form match.
 * Focus shows on the border, which is why this carries no `focus-ring`.
 */
export const fieldChrome = tv({
  base: 'w-full rounded-control border bg-surface-main px-inset-control py-3 text-body text-strong transition-colors duration-200 placeholder:text-placeholder focus:outline-none disabled:cursor-not-allowed disabled:opacity-60',
  variants: {
    invalid: {
      true: 'border-error text-error',
      false: 'border-control hover:border-grey-700 focus:border-brand',
    },
    trigger: { true: 'inline-flex cursor-pointer items-center justify-between gap-2 text-left' },
    multiline: { true: 'resize-y' },
  },
})
