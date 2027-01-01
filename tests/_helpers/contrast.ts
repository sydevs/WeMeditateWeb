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
export function variables(css: string, selector: RegExp): Map<string, string> {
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

/** The value a variable ends at, through the `var()` references between. */
export function resolveVariable(
  name: string,
  valueOf: (name: string) => string | undefined,
): string | undefined {
  const value = valueOf(name)
  const next = value?.match(/^var\(--([\w-]+)\)$/)?.[1]

  return next ? resolveVariable(next, valueOf) : value
}

/** A colour variable's hex on a surface, or null where the name is no colour. */
export function colorOn(surface: SurfaceName, name: string): string | null {
  const value = resolveVariable(
    name,
    (each) => SURFACE_VARIABLES[surface].get(each) ?? SURFACE_VARIABLES.light.get(each),
  )

  return value && /^#[0-9a-f]{3,8}$/i.test(value) ? value : null
}

const channels = (hex: string): number[] => {
  const digits =
    hex.length < 6 ? hex.slice(1).replace(/\w/g, (digit) => digit + digit) : hex.slice(1)

  return (digits.match(/../g) ?? []).map((pair) => parseInt(pair, 16))
}

/** A see-through colour as it looks painted over an opaque one. */
export function blend(color: string, background: string, opacity = 1): string {
  const [r, g, b, a = 255] = channels(color)
  const alpha = (a / 255) * opacity
  const under = channels(background)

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
const textColor = (name: string): string | null =>
  colorOn('light', `text-${name}`) ?? colorOn('light', name)

/** `bg-teal/90`, painted over the white of a page. */
const fillColor = (name: string): string | null => {
  const [token, opacity = '100'] = name.split('/')
  const hex = colorOn('light', token)

  return hex && blend(hex, WHITE, Number(opacity) / 100)
}

// The variants before a class are the state it shows in: `hover:`, `data-[state=open]:`, or none.
const STATE = String.raw`(?<![\w:\]-])((?:[a-z][\w-]*(?:\[[^\]\s]*\])?:)*)`
const TEXT = new RegExp(String.raw`${STATE}text-([a-z][a-z0-9-]*)(?![\w/-])`, 'g')
const FILL = new RegExp(String.raw`${STATE}bg-([a-z][a-z0-9-]*(?:\/\d+)?)(?![\w-])`, 'g')

interface Named {
  readonly state: string
  readonly name: string
  readonly hex: string
}

/** Each colour a class list names, with its state. A glyph's own (`icon:`) is no text. */
const named = (
  classes: string,
  pattern: RegExp,
  resolve: (name: string) => string | null,
): Named[] =>
  [...classes.matchAll(pattern)].flatMap(([, state, name]) => {
    const hex = state.includes('icon:') ? null : resolve(name)

    return hex ? [{ state, name, hex }] : []
  })

/** The text colours too light for white and too dark for `teal`, the two backgrounds there are. */
export function unreadableText(classes: string): string[] {
  const backgrounds = [WHITE, colorOn('light', 'teal') ?? '']

  return named(classes, TEXT, textColor)
    .filter(({ hex }) => backgrounds.every((each) => contrast(blend(hex, each), each) < 4.5))
    .map(({ name }) => name)
}

interface Pair {
  readonly text: string
  readonly fill: string
  readonly ratio: number
}

/**
 * Each text and fill a class list shows together on a white page: at rest, then in each state with
 * what that state changes.
 */
export function textOnFills(classes: string): Pair[] {
  const texts = named(classes, TEXT, textColor)
  const fills = named(classes, FILL, fillColor)
  const shownIn = (all: Named[], state: string) => {
    const own = all.filter((each) => each.state === state)

    return own.length > 0 ? own : all.filter((each) => each.state === '')
  }

  return [...new Set([...texts, ...fills].map(({ state }) => state))].flatMap((state) =>
    shownIn(texts, state).flatMap((text) =>
      shownIn(fills, state).map((fill) => ({
        text: text.name,
        fill: fill.name,
        ratio: contrast(blend(text.hex, WHITE), fill.hex),
      })),
    ),
  )
}
