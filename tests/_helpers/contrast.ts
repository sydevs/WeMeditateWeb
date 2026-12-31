/**
 * WCAG contrast, and the theme's own hex for a colour.
 *
 * Two specs measure the same thing from different ends — `layouts/tailwind.test.ts` on what each
 * surface sets, `tests/guards/text-contrast.test.ts` on the classes a component names — so the
 * formula and the lookup live here rather than once per spec, where they could disagree about a
 * borderline pair.
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const layouts = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'layouts')
const read = (file: string) => readFileSync(join(layouts, file), 'utf8')

/** Every `--name: value;` in the blocks `selector` opens, a later one winning as it does in CSS. */
function variables(css: string, selector: RegExp): Map<string, string> {
  const blocks = [...css.matchAll(new RegExp(`^(?:${selector.source}) \\{([^}]*)\\}`, 'gm'))]

  return new Map(
    blocks.flatMap(([, body]) =>
      [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]),
    ),
  )
}

/** What each surface sets: the design's tokens, then what `tailwind.css` changes. */
export const SURFACE_VARIABLES = {
  light: variables(
    `${read('tokens.css')}\n${read('tailwind.css')}`,
    /:root(?:,\n\.surface-light)?/,
  ),
  dark: variables(read('tailwind.css'), /\.surface-dark/),
}

export type SurfaceName = keyof typeof SURFACE_VARIABLES

/** A colour variable's hex on a surface, or null where the name is no colour. */
export function colorOn(surface: SurfaceName, name: string): string | null {
  const value = SURFACE_VARIABLES[surface].get(name) ?? SURFACE_VARIABLES.light.get(name)
  const next = value?.match(/^var\(--([\w-]+)\)$/)?.[1]

  if (next) return colorOn(surface, next)

  return value && /^#[0-9a-f]{3,8}$/i.test(value) ? value : null
}

const channels = (hex: string): number[] => {
  const digits =
    hex.length < 6 ? hex.slice(1).replace(/\w/g, (digit) => digit + digit) : hex.slice(1)

  return (digits.match(/../g) ?? []).map((pair) => parseInt(pair, 16))
}

/** A see-through colour as it looks painted over an opaque one. */
export function over(color: string, ground: string, opacity = 1): string {
  const [r, g, b, a = 255] = channels(color)
  const alpha = (a / 255) * opacity
  const under = channels(ground)

  return `#${[r, g, b]
    .map((channel, i) => Math.round(channel * alpha + under[i] * (1 - alpha)))
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`
}

/** WCAG 2.1 relative-luminance contrast between two opaque colours. */
export function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = channels(hex).map((channel) => {
      const c = channel / 255

      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })

    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)

  return (hi + 0.05) / (lo + 0.05)
}

const WHITE = '#ffffff'

/** `text-soft` is the role of that name, and `text-grey-900` the colour. */
const textColor = (name: string): string | null => {
  const hex = colorOn('light', `text-${name}`) ?? colorOn('light', name)

  return hex && over(hex, WHITE)
}

/** `bg-teal/90`, painted over the white of a page. */
const fillColor = (name: string): string | null => {
  const [token, opacity = '100'] = name.split('/')
  const hex = colorOn('light', token)

  return hex && over(hex, WHITE, Number(opacity) / 100)
}

const TEXT = /(?<![\w-])((?:hover:)?)text-([a-z][a-z0-9-]*)(?![\w/-])/g
const FILL = /(?<![\w-])((?:hover:)?)bg-([a-z][a-z0-9-]*(?:\/\d+)?)(?![\w-])/g

export interface Pair {
  readonly text: string
  readonly fill: string
  readonly ratio: number
}

/**
 * Each text and fill a class list shows together on a white page: at rest, and hovered with what
 * hovering changes.
 */
export function pairs(classes: string): Pair[] {
  const named = (pattern: RegExp, resolve: (name: string) => string | null) => {
    const all = [...classes.matchAll(pattern)]
      .map(([, state, name]) => ({ hover: state !== '', name, hex: resolve(name) }))
      .flatMap(({ hex, ...rest }) => (hex ? [{ ...rest, hex }] : []))

    return { rest: all.filter(({ hover }) => !hover), hover: all.filter(({ hover }) => hover) }
  }
  const texts = named(TEXT, textColor)
  const fills = named(FILL, fillColor)
  const between = (some: typeof texts.rest, grounds: typeof fills.rest) =>
    some.flatMap((text) =>
      grounds.map((fill) => ({
        text: text.name,
        fill: fill.name,
        ratio: contrast(text.hex, fill.hex),
      })),
    )

  return [
    ...between(texts.rest, fills.rest),
    ...(texts.hover.length + fills.hover.length > 0
      ? between(
          texts.hover.length > 0 ? texts.hover : texts.rest,
          fills.hover.length > 0 ? fills.hover : fills.rest,
        )
      : []),
  ]
}
