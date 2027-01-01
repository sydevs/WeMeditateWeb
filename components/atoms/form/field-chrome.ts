import { tv } from '@/lib/styles/tv'

/**
 * The box every text-like field draws, so inputs stacked in one form match.
 * Focus thickens the border to 2px, which is why this carries no `focus-ring`.
 */
export const fieldChrome = tv({
  base: 'min-h-13 w-full rounded-control border bg-surface-main px-inset-control py-3 text-body text-strong transition-colors duration-200 placeholder:text-placeholder focus:outline-2 focus:-outline-offset-1 disabled:cursor-not-allowed disabled:opacity-60',
  variants: {
    invalid: {
      true: 'border-error text-error focus:outline-(--text-error)',
      false: 'border-control hover:border-brand focus:border-brand focus:outline-(--border-brand)',
    },
    trigger: { true: 'inline-flex cursor-pointer items-center justify-between gap-2 text-left' },
    multiline: { true: 'resize-y' },
  },
})
