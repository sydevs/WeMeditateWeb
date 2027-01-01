import { describe, it, expect } from 'vitest'
import { SURFACES } from '@/components/storybook/StorySurface'
import { buildTheme, cssRule } from '@/tests/guards/_source-scan'
import {
  colorOn,
  contrast,
  blend,
  SURFACE_VARIABLES,
  type SurfaceName,
} from '@/tests/_helpers/contrast'

const declared = (block: string, property: string): string =>
  block.match(new RegExp(`${property}:\\s*([^;]+);`))?.[1].trim() ?? ''

describe('surfaces', () => {
  // Without `@theme inline`, a class would read the colour `:root` had, and a nested
  // `surface-dark` could never change what `text-soft` draws.
  it('resolve a token at the element, not at :root', async () => {
    const css = await buildTheme(['text-soft', 'border-control', 'bg-surface-soft'])

    expect(declared(cssRule(css, '.text-soft'), 'color')).toBe('var(--text-soft)')
    expect(declared(cssRule(css, '.border-control'), 'border-color')).toBe('var(--border-control)')
    expect(declared(cssRule(css, '.bg-surface-soft'), 'background-color')).toBe(
      'var(--surface-soft)',
    )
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
  const BACKGROUNDS = { light: '#ffffff', dark: colorOn('light', 'teal') ?? '' }

  it.each(
    (['light', 'dark'] as SurfaceName[]).flatMap((surface) => [
      ...['strongest', 'strong', 'medium', 'soft', 'brand', 'error', 'placeholder'].map(
        (role) => [`text-${role}`, surface, 4.5] as const,
      ),
      ['border-control', surface, 3] as const,
      ['focus-ring', surface, 3] as const,
    ]),
  )('clear the bar for %s on %s', (name, surface, bar) => {
    const background = BACKGROUNDS[surface]

    expect(
      contrast(blend(colorOn(surface, name) ?? '', background), background),
    ).toBeGreaterThanOrEqual(bar)
  })

  // Storybook's backgrounds menu is a value, not a stylesheet, so its dark entry restates this
  // colour by hand.
  it('are the background a dark story draws behind the component', () => {
    expect(SURFACES.dark.value).toBe(BACKGROUNDS.dark)
  })

  // `Playlist`'s playing row paints `surface-brand` and declares `surface-dark` on it, so every
  // value above holds there only while the two name one colour.
  it('are measured on the background a component paints to declare them', () => {
    expect(colorOn('light', 'surface-brand')).toBe(BACKGROUNDS.dark)
  })

  // `Button` neutral/flat, `Alert` notice and `EmbedButton`'s snippet box all put `text-strong` on
  // these two fills. On a dark background, a lighter fill takes that pair below 4.5:1.
  it.each(
    (['light', 'dark'] as SurfaceName[]).flatMap((surface) =>
      ['surface-soft', 'surface-track'].map((fill) => [fill, surface] as const),
    ),
  )('clear 4.5:1 for text-strong on %s on %s', (fill, surface) => {
    const painted = blend(colorOn(surface, fill) ?? '', BACKGROUNDS[surface])

    expect(
      contrast(blend(colorOn(surface, 'text-strong') ?? '', painted), painted),
    ).toBeGreaterThanOrEqual(4.5)
  })
})

describe('surface-main', () => {
  // The text on it turns white with the surface, so a white background would hide it.
  it('is see-through on dark, and white again on a light card inside', () => {
    expect(SURFACE_VARIABLES.dark.get('surface-main')).toBe('transparent')
    expect(colorOn('light', 'surface-main')).toBe('#ffffff')
  })
})

describe('focus-ring', () => {
  // A ring colour alone compiles to `--tw-ring-color` and no `box-shadow` —
  // `Link` shipped eight of them that drew nothing (#133).
  it('draws a ring, only on :focus-visible', async () => {
    const css = await buildTheme(['focus-ring'])
    const block = cssRule(css, '.focus-ring:focus-visible')

    expect(block).toContain('box-shadow:')
    expect(declared(block, '--tw-ring-color')).toBe('var(--focus-ring)')
    expect(declared(block, '--tw-ring-offset-color')).toBe('var(--focus-ring-offset)')
    expect(declared(block, 'outline-style')).toBe('none')
    expect(cssRule(css, '.focus-ring')).toBe('')
  })
})
