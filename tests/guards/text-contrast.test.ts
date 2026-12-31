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
import { pairs } from '@/tests/_helpers/contrast'
import { repoRoot, readSource, sourceFiles } from './_source-scan'

const colors = ['primary', 'coral', 'neutral'] as const
const variants = ['solid', 'flat', 'bordered', 'floating', 'ghost', 'link'] as const

/** Every fill each of `Button`'s looks draws, beside its label. A look with no fill at rest or hovered has no pair. */
const BUTTONS = colors.flatMap((color) =>
  variants.flatMap((variant) => {
    const props: ButtonProps = { color, variant, children: 'x' }
    const classes = renderToStaticMarkup(createElement(Button, props))

    return pairs(classes).map((pair) => ({ name: `${color} ${variant}`, ...pair }))
  }),
)

/** Stories supply their own fixture copy, so `sourceFiles` leaves them out. */
const COMPONENTS = sourceFiles([
  'components/**/*.tsx',
  'components/**/*.ts',
  'pages/**/*.tsx',
  'layouts/**/*.tsx',
]).filter((file) => !file.endsWith('Button.tsx'))

const lines = COMPONENTS.flatMap((path) =>
  readSource(path)
    .split('\n')
    .map((line, index) => ({ line, at: `${path.slice(repoRoot.length + 1)}:${index + 1}` })),
)

/**
 * The design's own words that no reader may depend on: 2.71:1 and 1.74:1. SC 1.4.3 exempts a
 * disabled control and decoration, and nothing here draws either yet.
 */
const TOO_FAINT =
  /(?<![\w-])text-(faint|disabled|grey-[2-6]00|coral|sage|yellow|light-\w+)(?![\w-])/

describe('text contrast', () => {
  // `it.each` over an empty list creates no test and reports nothing, so the
  // count is what makes a parse failure visible.
  it('reads a fill and a label off every look that has a fill', () => {
    expect([...new Set(BUTTONS.map(({ name }) => name))].sort()).toEqual([
      'coral bordered',
      'coral flat',
      'coral floating',
      'coral ghost',
      'coral solid',
      'neutral bordered',
      'neutral flat',
      'neutral floating',
      'neutral ghost',
      'neutral solid',
      'primary bordered',
      'primary flat',
      'primary floating',
      'primary ghost',
      'primary solid',
    ])
  })

  it.each(BUTTONS)('clears 4.5:1 for a $name button ($text on $fill)', ({ ratio }) => {
    expect(ratio).toBeGreaterThanOrEqual(4.5)
  })

  it('names no colour under the bar for text', () => {
    const found = lines.filter(({ line }) => TOO_FAINT.test(line))

    expect(found.map(({ at, line }) => `${at} — ${TOO_FAINT.exec(line)?.[0]}`)).toEqual([])
  })

  // A component that paints its own fill and its own label on one line owes the pair, whatever
  // either names.
  it('clears 4.5:1 for a label on a fill it names itself', () => {
    const measured = lines.flatMap(({ line, at }) => pairs(line).map((pair) => ({ at, ...pair })))

    expect(measured.length).toBeGreaterThan(5)
    expect(
      measured
        .filter(({ ratio }) => ratio < 4.5)
        .map(({ at, text, fill, ratio }) => `${at} — ${text} on ${fill} (${ratio.toFixed(2)}:1)`),
    ).toEqual([])
  })
})
