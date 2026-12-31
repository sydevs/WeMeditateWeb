/**
 * The site's tokens are the design system's.
 *
 * `layouts/tokens.json` is the design's own file, copied whole. `layouts/tokens.css` restates it for
 * Tailwind, and nothing else holds the two together. After a newer copy lands, each failure here
 * names one token to change: docs/design-tokens.md says how.
 */

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compile } from 'tailwindcss'
import { describe, it, expect } from 'vitest'
import { SURFACES } from '@/components/storybook/StorySurface'
import tokens from '@/layouts/tokens.json'
import { TOKEN_NAMES } from '@/lib/styles/tv'
import { colorOn, contrast, over, SURFACE_VARIABLES } from '@/tests/_helpers/contrast'
import { layoutsDir, loadTailwindStylesheet, repoRoot, themeStylesheet } from './_source-scan'

const tokensCss = readFileSync(join(layoutsDir, 'tokens.css'), 'utf8')

/** `{grey-900}` is a reference to another token. */
const reference = (value: string) => value.replace(/^\{(.+)\}$/, 'var(--$1)')
const rem = (value: string) => value.replace(/^([\d.]+)px$/, (_, px) => `${Number(px) / 16}rem`)
const spaced = (value: string) => value.replace(/,(?=\S)/g, ', ')

/** Every variable the design declares, as `tokens.css` must spell it. */
const EXPECTED = new Map<string, string>([
  ...tokens.color.tokens.map(({ name, value }) => [name, reference(value.light)] as const),
  ...tokens.shadow.tokens.map(({ name, value }) => [name, spaced(value)] as const),
  ...[...tokens.spacing.tokens, ...tokens.fontSize.tokens].map(
    ({ name, value }) => [name, rem(value)] as const,
  ),
  ...[
    ...tokens.radius.tokens,
    ...tokens.borderWidth.tokens,
    ...tokens.fontWeight.tokens,
    ...tokens.lineHeight.tokens,
    ...tokens.letterSpacing.tokens,
  ].map(({ name, value }) => [name, String(value)] as const),
  ...Object.entries(tokens.type.families).map(([name, value]) => [`font-${name}`, value] as const),
])

/** What `tokens.css` declares, outside its `@theme` block and its utilities. */
const DECLARED = new Map(
  [...tokensCss.matchAll(/^:root(?:,\n\.surface-light)? \{([^}]*)\}/gm)].flatMap(([, body]) =>
    [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]),
  ),
)

const styles = tokens.type.groups.flatMap((group) => group.styles)

/** Each token's class, and the variable that class must read. `space-*` and the bare sizes have none. */
const CLASSES: [string, string][] = [
  ...tokens.color.tokens.map(({ name }): [string, string] => [
    /^(text|border)-/.test(name) ? name : `bg-${name}`,
    name,
  ]),
  ...tokens.spacing.tokens
    .filter(({ name }) => !name.startsWith('space-'))
    .flatMap(({ name }): [string, string][] => [
      [`mt-${name}`, name],
      ...(name.startsWith('gap-') ? [[name, name] as [string, string]] : []),
    ]),
  ...tokens.radius.tokens
    // `rounded-full` is Tailwind's own, and draws the same round end.
    .filter(({ name }) => name !== 'radius-full')
    .map(({ name }): [string, string] => [name.replace('radius', 'rounded'), name]),
  ...tokens.shadow.tokens.map(({ name }): [string, string] => [name, name]),
  ['border-1_5', 'border-1_5'],
  ...tokens.fontWeight.tokens.map(({ name }): [string, string] => [
    name.replace('weight', 'font'),
    name,
  ]),
  ...tokens.lineHeight.tokens.map(({ name }): [string, string] => [
    name.replace('line', 'leading'),
    name,
  ]),
  ...tokens.letterSpacing.tokens.map(({ name }): [string, string] => [
    name.replace('track', 'tracking'),
    name,
  ]),
]

const compiler = await compile(themeStylesheet, {
  base: layoutsDir,
  loadStylesheet: loadTailwindStylesheet,
})
const css = compiler.build([
  ...CLASSES.map(([utility]) => utility),
  ...styles.map(({ name }) => `text-${name}`),
])

/** The declarations a class compiles to. */
const rule = (utility: string): string =>
  css.match(new RegExp(`\\n  \\.${utility} \\{([^}]*)\\}`))?.[1] ?? ''

/** A declaration's value, with the variables it reads replaced by theirs. */
const computed = (block: string, property: string): string =>
  (block.match(new RegExp(`(?:^|\\s)${property}: ([^;]+);`))?.[1] ?? '')
    .replace(/var\(--tw-[\w-]+, (var\(--[\w-]+\))\)/, '$1')
    .replace(/var\(--([\w-]+)\)/, (_, name) => DECLARED.get(name) ?? `undeclared --${name}`)

describe('layouts/tokens.css', () => {
  it('declares every token of the design, at its value, and no other', () => {
    expect(EXPECTED.size).toBeGreaterThan(100)
    expect(Object.fromEntries(DECLARED)).toEqual(Object.fromEntries(EXPECTED))
  })

  it.each(CLASSES)('compiles %s to its token', (utility, name) => {
    expect(rule(utility)).toContain(`var(--${name})`)
  })

  it.each(styles)('draws text-$name as the design does', (style) => {
    const block = rule(`text-${style.name}`)
    const tracking = computed(block, 'letter-spacing')

    expect({
      fontSize: computed(block, 'font-size'),
      fontWeight: computed(block, 'font-weight'),
      lineHeight: computed(block, 'line-height'),
      letterSpacing: tracking === '0' ? '0px' : tracking,
      italic: block.includes('font-style: italic'),
      capitals: block.includes('text-transform: uppercase'),
    }).toEqual({
      fontSize: rem(style.fontSize),
      fontWeight: String(style.fontWeight),
      lineHeight: String(style.lineHeight),
      letterSpacing: style.letterSpacing,
      italic: 'fontStyle' in style,
      // The design says this in the style's note, and in no field.
      capitals: /set in capitals/i.test(style.usage),
    })
  })
})

describe('layouts/fonts.css', () => {
  it('loads the files the design names, at their weights', () => {
    const fontsCss = readFileSync(join(layoutsDir, 'fonts.css'), 'utf8')
    const faces = [...fontsCss.matchAll(/@font-face \{([^}]*)\}/g)].map(([, face]) => ({
      weight: face.match(/font-weight: (\d+)/)?.[1],
      file: face.match(/url\('\/fonts\/raleway\/([^']+)'\)/)?.[1],
    }))

    expect(faces).toEqual(
      tokens.type.fonts.map(({ weight, file }) => ({ weight, file: file.replace('fonts/', '') })),
    )
    for (const { file } of faces) {
      expect(existsSync(join(repoRoot, 'public/fonts/raleway', file ?? '')), file).toBe(true)
    }
  })
})

// A name tailwind-merge does not know is taken for a colour, and dropped beside a real one.
describe('lib/styles/tv.ts', () => {
  it('knows every token name', () => {
    const names = (list: { name: string }[], prefix = '') =>
      list
        .filter(({ name }) => name.startsWith(prefix))
        .map(({ name }) => name.slice(prefix.length))

    expect(TOKEN_NAMES).toEqual({
      text: names(styles),
      spacing: names(tokens.spacing.tokens).filter((name) => !name.startsWith('space-')),
      radius: names(tokens.radius.tokens, 'radius-'),
      shadow: names(tokens.shadow.tokens, 'shadow-'),
      'font-weight': names(tokens.fontWeight.tokens, 'weight-'),
      leading: names(tokens.lineHeight.tokens, 'line-'),
      tracking: names(tokens.letterSpacing.tokens, 'track-'),
    })
  })
})

/**
 * Where `layouts/tailwind.css` replaces a value of the design's, and the contrast that asks for it:
 * 4.5:1 for text, 3:1 for a field's outline (WCAG 2.1 SC 1.4.3 and 1.4.11).
 */
const OVERRIDES = { 'text-error': 4.5, 'text-placeholder': 4.5, 'border-control': 3 }

describe("the site's changes to the design", () => {
  const design = (name: string): string => {
    const value = EXPECTED.get(name) ?? ''
    const next = value.match(/^var\(--(.+)\)$/)?.[1]

    return next ? design(next) : value
  }

  it('changes only the tokens listed here', () => {
    const changed = [...DECLARED].filter(
      ([name, value]) => SURFACE_VARIABLES.light.get(name) !== value,
    )

    expect(changed.map(([name]) => name).sort()).toEqual(Object.keys(OVERRIDES).sort())
  })

  // Fails when a newer design passes on its own: the site's value has no reason left, so delete it.
  it.each(Object.entries(OVERRIDES))('needs its own %s, for %f:1', (name, bar) => {
    expect(contrast(over(design(name), '#ffffff'), '#ffffff')).toBeLessThan(bar)
    expect(contrast(colorOn('light', name) ?? '', '#ffffff')).toBeGreaterThanOrEqual(bar)
  })
})

// Storybook's backgrounds menu takes a colour value, not a class, so the hex is written twice.
describe("the library's dark surface", () => {
  it("is the theme's teal", () => {
    expect(SURFACES.dark.value).toBe(DECLARED.get('teal'))
  })
})
