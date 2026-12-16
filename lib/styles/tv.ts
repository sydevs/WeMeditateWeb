import { twMerge } from 'tailwind-merge'
import { createTV, type VariantProps } from 'tailwind-variants/lite'

/**
 * The `tv()` every recipe is built with. It merges conflicting classes, so a
 * variant's or a caller's `px-6` replaces the base `px-2` instead of shipping
 * beside it and leaving stylesheet order to pick.
 *
 * ⚠ Never import `tv` from the package itself: its default entry bundles a
 * second merge engine, and bare `lite` merges nothing.
 *
 * shortcut: tailwind-merge cannot read our `@theme`, so extend it here when the
 * theme adds a token outside Tailwind's own scales (colours need nothing).
 */
export const tv = createTV({ twMerge })

export type { VariantProps }
