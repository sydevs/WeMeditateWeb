import { extendTailwindMerge } from 'tailwind-merge'
import { createTV, type VariantProps } from 'tailwind-variants/lite'

/**
 * The design system's names, which tailwind-merge cannot read from the stylesheet. It would take
 * `text-body` for a colour and drop it beside `text-soft`. `design-tokens.test.ts` compares these
 * with `layouts/tokens.json`; a new colour needs no entry.
 */
// prettier-ignore
export const TOKEN_NAMES = {
  text: [
    'display-xl', 'display-l', 'display-m', 'display-s',
    'headline-xl', 'headline-light', 'headline-l', 'headline-m',
    'title', 'title-s', 'lead',
    'body', 'body-strong', 'body-bold', 'reading', 'reading-strong', 'quote',
    'small', 'small-strong', 'caption', 'caption-strong', 'micro',
    'overline', 'overline-s',
  ],
  spacing: [
    'inset-page', 'inset-control',
    'gap-inline', 'gap-heading', 'gap-items', 'gap-paragraphs', 'gap-blocks', 'gap-groups',
    'gap-sections', 'gap-header', 'gap-buttons', 'gap-footer', 'gap-end',
  ],
  radius: ['6', '8', '12', '16', 'full', 'control', 'card', 'sheet', 'panel'],
  shadow: ['card', 'tile', 'button'],
  'font-weight': ['regular', 'medium', 'semibold', 'bold'],
  leading: ['none', 'tight', 'snug', 'normal', 'airy', 'caps'],
  tracking: ['none', 'slight', 'soft', 'wide', 'caps', 'caps-wide'],
}

/** `gap-items` is the token's name and the whole class, so it is no `gap-<spacing>`. */
const gap = TOKEN_NAMES.spacing
  .filter((name) => name.startsWith('gap-'))
  .map((name) => name.slice(4))

const twMerge = extendTailwindMerge({
  extend: {
    theme: TOKEN_NAMES,
    classGroups: { gap: [{ gap }], 'border-w': [{ border: ['1_5'] }] },
  },
})

/**
 * The `tv()` every recipe is built with. It merges conflicting classes, so a
 * variant's or a caller's `px-6` replaces the base `px-2` instead of shipping
 * beside it and leaving stylesheet order to pick.
 *
 * ⚠ Never import `tv` from the package itself: its default entry bundles a
 * second merge engine, and bare `lite` merges nothing.
 */
export const tv = createTV({ twMerge })

export type { VariantProps }
