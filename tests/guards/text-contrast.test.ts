/**
 * Normal-size text must clear the 4.5:1 of WCAG 2.1 SC 1.4.3 on the fill beside it.
 * `layouts/tailwind.test.ts` covers what each surface sets; this covers the pairs a component
 * spells itself, read on the light surface.
 *
 * `Button` is rendered, because only its merged class list puts a fill beside the label of one
 * variant. Everything else is read from the source one line at a time, so a background named two
 * elements up is invisible here.
 */

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect } from 'vitest'

import { Button, type ButtonProps } from '@/components/atoms/Button'
import { unreadableText, textOnFills } from '@/tests/_helpers/contrast'
import { componentGlobs, repoRoot, readSource, sourceFiles } from './_source-scan'

const colors = ['primary', 'coral', 'neutral'] as const
const variants = ['solid', 'flat', 'bordered', 'floating', 'ghost', 'link'] as const

/** Every fill each of `Button`'s looks draws, beside its label. A look with no fill at rest or hovered has no pair. */
const BUTTONS = colors.flatMap((color) =>
  variants.flatMap((variant) => {
    const props: ButtonProps = { color, variant, children: 'x' }
    const classes = renderToStaticMarkup(createElement(Button, props))

    return textOnFills(classes).map((pair) => ({ name: `${color} ${variant}`, ...pair }))
  }),
)

/** Stories supply their own fixture copy, so `sourceFiles` leaves them out. */
const COMPONENTS = sourceFiles([...componentGlobs, 'components/**/*.ts'])

const lines = COMPONENTS.flatMap((path) =>
  readSource(path)
    .split('\n')
    .map((line, index) => ({ line, at: `${path.slice(repoRoot.length + 1)}:${index + 1}` })),
)

describe('text contrast', () => {
  // `it.each` over an empty list creates no test and reports nothing, so the
  // count is what makes a parse failure visible.
  it('reads a fill and a label off every look that has a fill', () => {
    expect([...new Set(BUTTONS.map(({ name }) => name))].sort()).toEqual(
      colors
        .flatMap((color) =>
          variants.filter((variant) => variant !== 'link').map((variant) => `${color} ${variant}`),
        )
        .sort(),
    )
  })

  it.each(BUTTONS)('clears 4.5:1 for a $name button ($text on $fill)', ({ ratio }) => {
    expect(ratio).toBeGreaterThanOrEqual(4.5)
  })

  // SC 1.4.3 exempts a disabled control and decoration, and nothing here draws either yet.
  it('names no text colour that is readable on neither background', () => {
    expect(unreadableText('text-faint text-disabled text-coral text-teal-tint-70')).toHaveLength(4)
    expect(
      lines.flatMap(({ line, at }) => unreadableText(line).map((name) => `${at} — ${name}`)),
    ).toEqual([])
  })

  it('measures a state against what it leaves unchanged', () => {
    expect(
      textOnFills('bg-white text-grey-800 active:bg-teal active:text-white').map(
        ({ text, fill }) => `${text} on ${fill}`,
      ),
    ).toEqual(['grey-800 on white', 'white on teal'])
  })

  // A component that paints its own fill and its own label on one line owes the pair, whatever
  // either names.
  it('clears 4.5:1 for a label on a fill it names itself', () => {
    const measured = lines.flatMap(({ line, at }) =>
      textOnFills(line).map((pair) => ({ at, ...pair })),
    )

    expect(measured.length).toBeGreaterThan(5)
    expect(
      measured
        .filter(({ ratio }) => ratio < 4.5)
        .map(({ at, text, fill, ratio }) => `${at} — ${text} on ${fill} (${ratio.toFixed(2)}:1)`),
    ).toEqual([])
  })
})
