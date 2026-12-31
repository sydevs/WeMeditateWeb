import { describe, it, expect } from 'vitest'
import { compile } from 'tailwindcss'
import { layoutsDir, loadTailwindStylesheet, themeStylesheet } from '@/tests/guards/_source-scan'
import {
  colorOn,
  contrast,
  over,
  SURFACE_VARIABLES,
  type SurfaceName,
} from '@/tests/_helpers/contrast'

/** Compiles the real stylesheet for the given class candidates. */
async function build(candidates: string[]): Promise<string> {
  const compiler = await compile(themeStylesheet, {
    base: layoutsDir,
    loadStylesheet: loadTailwindStylesheet,
  })

  return compiler.build(candidates)
}

/** Every declaration under `selector`, across all the blocks that use it. */
const rule = (css: string, selector: string): string =>
  [
    ...css.matchAll(
      new RegExp(`(?:^|[\\s}])${selector.replace(/[.:]/g, '\\$&')}\\s*\\{([^}]*)\\}`, 'g'),
    ),
  ]
    .map(([, block]) => block)
    .join('')

const declared = (block: string, property: string): string =>
  block.match(new RegExp(`${property}:\\s*([^;]+);`))?.[1].trim() ?? ''

describe('surfaces', () => {
  // Without `@theme inline`, a class would read the colour `:root` had, and a nested
  // `surface-dark` could never change what `text-soft` draws.
  it('resolve a token at the element, not at :root', async () => {
    const css = await build(['text-soft', 'border-control', 'bg-surface-soft', 'mt-gap-items'])

    expect(declared(rule(css, '.text-soft'), 'color')).toBe('var(--text-soft)')
    expect(declared(rule(css, '.border-control'), 'border-color')).toBe('var(--border-control)')
    expect(declared(rule(css, '.bg-surface-soft'), 'background-color')).toBe('var(--surface-soft)')
  })

  // A misspelt name would change nothing, and a card inside the dark surface that sets
  // `surface-light` would keep a white it never got back.
  it('change on dark only what light sets', () => {
    const names = [...SURFACE_VARIABLES.dark.keys()]

    expect(names.length).toBeGreaterThan(10)
    expect(names.filter((name) => !SURFACE_VARIABLES.light.has(name))).toEqual([])
  })

  // 4.5:1 is WCAG 2.1 SC 1.4.3 for normal-size text, and 3:1 is SC 1.4.11 for a field's outline.
  // The design's `text-faint` and `text-disabled` clear neither, so nothing readable uses them.
  const GROUNDS = { light: '#ffffff', dark: colorOn('light', 'teal') ?? '' }

  it.each(
    (['light', 'dark'] as SurfaceName[]).flatMap((surface) => [
      ...['strongest', 'strong', 'medium', 'soft', 'brand', 'error'].map(
        (role) => [`text-${role}`, surface, 4.5] as const,
      ),
      ['border-control', surface, 3] as const,
      ['focus-ring', surface, 3] as const,
    ]),
  )('clear the bar for %s on %s', (name, surface, bar) => {
    const ground = GROUNDS[surface]

    expect(contrast(over(colorOn(surface, name) ?? '', ground), ground)).toBeGreaterThanOrEqual(bar)
  })
})

describe('focus-ring', () => {
  // A ring colour alone compiles to `--tw-ring-color` and no `box-shadow` —
  // `Link` shipped eight of them that drew nothing (#133).
  it('draws a ring, only on :focus-visible', async () => {
    const css = await build(['focus-ring'])
    const block = rule(css, '.focus-ring:focus-visible')

    expect(block).toContain('box-shadow:')
    expect(declared(block, '--tw-ring-color')).toBe('var(--focus-ring)')
    expect(declared(block, '--tw-ring-offset-color')).toBe('var(--focus-ring-offset)')
    expect(declared(block, 'outline-style')).toBe('none')
    expect(rule(css, '.focus-ring')).toBe('')
  })
})
