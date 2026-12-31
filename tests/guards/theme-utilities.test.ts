/**
 * A utility naming an undeclared token compiles to no CSS, and nothing says so: not the build, not
 * the linter, not the suite. #176's dead classes were visible all the same, because v4 defaults a
 * border colour and an SVG `fill` to `currentColor`.
 *
 * Tailwind itself decides what is dead: `candidatesToCss` compiles a candidate against the real
 * stylesheet and answers `null` when it emits nothing, so the guard models no token sets, no
 * keywords, no variants and no arbitrary-value syntax. It decides the **reach** too — a root takes
 * a colour exactly when `<root>-<a declared colour token>` compiles — so the list follows a
 * version bump on its own.
 */

import { describe, it, expect } from 'vitest'
import { globSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { __unstable__loadDesignSystem } from 'tailwindcss'
import {
  repoRoot,
  readSource,
  lineAt,
  blank,
  layoutsDir,
  loadTailwindStylesheet,
  themeStylesheet,
} from './_source-scan'

/** `@source "../components";` — the inline form declares classes, not paths. */
const SCANNED_DIRS = [...themeStylesheet.matchAll(/@source\s+"\.\.\/([^"]+)"/g)].map(
  ([, dir]) => dir,
)

const designSystem = await __unstable__loadDesignSystem(themeStylesheet, {
  base: layoutsDir,
  loadStylesheet: loadTailwindStylesheet,
})

/**
 * Probed with a declared token that only its own namespace knows: a colour, a line height and a
 * tracking. The weights and corners have none (`medium`, `6`), so `font` and `rounded` are named.
 */
const WATCHED_PREFIXES = ((): string[] => {
  const roots = designSystem.utilities.keys('functional')
  const taking = (token: string) => {
    const compiled = designSystem.candidatesToCss(roots.map((root) => `${root}-${token}`))

    return roots.filter((_, i) => compiled[i] !== null)
  }

  return [...['teal', 'airy', 'caps-wide'].flatMap(taking), 'font', 'rounded']
})()

/**
 * Longest root first, so `mask-x-from` wins over the `from` it contains. A variant prefix is
 * dropped: it cannot make a dead utility live, or a live one dead. The token opens and closes on
 * an alphanumeric with nothing class-shaped after, which keeps `` `bg-teal-${step}` `` out, and a
 * `:` or `=` next excludes the 44 CSS property names under a root that compile to nothing.
 */
// The leading lookbehind: a match preceded by `<word>-` is a slug, not a utility — `how-to-begin`
// is not a gradient stop.
const CANDIDATE = new RegExp(
  `(?<![a-z0-9-])(?:${[...WATCHED_PREFIXES]
    .sort((a, b) => b.length - a.length)
    .join('|')})-[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:/[a-z0-9.]+)?!?(?![a-z0-9:=-])`,
  'g',
)

interface DeadUtility {
  readonly utility: string
  readonly index: number
}

/**
 * The regions where a component writes CSS rather than classes: inside a class's `[…]`
 * (`transition-[color,border-color]`), in an inline `<style>` block
 * `stroke-width` is a property name, and a `style` prop holds CSS values under watched roots, whose
 * keys React spells in camelCase. Non-greedy to the first `}}`, which can only end the prop early —
 * a `}}` the object does not close cannot exist before the one that does.
 */
const CSS_REGIONS = [
  /-\[[^\]\s]*\]/g,
  /<style\b[^>]*>[\s\S]*?<\/style>/g,
  /\bstyle=\{\{[\s\S]*?\}\}/g,
]

/**
 * Blanks them, here rather than in `_source-scan`: the other guards read a file
 * and never a bare string, while `findDeadUtilities` is handed both, so the
 * strip has to sit with the matcher to apply in either case.
 */
function stripCss(source: string): string {
  return CSS_REGIONS.reduce(blank, source)
}

/** Every watched utility in `source` that the real stylesheet compiles to nothing. */
function findDeadUtilities(source: string): DeadUtility[] {
  const found = [...stripCss(source).matchAll(CANDIDATE)].map((match) => ({
    utility: match[0],
    index: match.index,
  }))
  const css = designSystem.candidatesToCss(found.map(({ utility }) => utility))

  return found.filter((_, i) => css[i] === null)
}

const utilitiesIn = (source: string): string[] =>
  findDeadUtilities(source).map(({ utility }) => utility)

describe('theme utilities', () => {
  it('compiles against the real stylesheet', () => {
    expect(SCANNED_DIRS).toContain('components')
    expect(WATCHED_PREFIXES).toContain('ring-offset')
    // A colour, a text style and a role: all three must reach the compiler.
    expect(utilitiesIn('text-grey-800 text-body text-soft')).toEqual([])
  })

  it("flags Tailwind's own scales, which the design system replaces", () => {
    const own =
      'bg-teal-400 text-gray-900 text-sm font-normal leading-relaxed tracking-widest rounded-lg shadow-lg'

    expect(utilitiesIn(own)).toEqual(own.split(' '))
  })

  it('flags the utilities #176 removed', () => {
    expect(utilitiesIn('className="font-raleway text-gray-dark border-gray-light"')).toEqual([
      'font-raleway',
      'text-gray-dark',
      'border-gray-light',
    ])
  })

  /**
   * The five the scale-and-`font-*` rule missed: a colour token off a numeric
   * scale (twice), two namespaces it never read, and a mistyped scale name.
   */
  it('flags a dead token in any namespace', () => {
    expect(
      utilitiesIn('text-error-light bg-accent-soft rounded-pill shadow-brand text-grey-650'),
    ).toEqual([
      'text-error-light',
      'bg-accent-soft',
      'rounded-pill',
      'shadow-brand',
      'text-grey-650',
    ])
  })

  it('accepts a declared token through a variant, an opacity and an important', () => {
    expect(utilitiesIn('hover:text-soft bg-teal/80 ring-offset-teal border-soft!')).toEqual([])
  })

  /** A keyword sharing a prefix with a token, which the old rule special-cased. */
  it('accepts a keyword that shares its prefix with a token', () => {
    expect(
      utilitiesIn(
        'text-center text-balance font-stretch-expanded border-x-2 rounded-full font-sans',
      ),
    ).toEqual([])
  })

  /** Out of scope: an arbitrary value names no token, and a slug is not a utility. */
  it('ignores an arbitrary value and a hyphenated slug', () => {
    expect(utilitiesIn('text-[16px] bg-(--surface-tint) how-to-begin my-rounded-thing')).toEqual([])
  })

  it('ignores a CSS property and an attribute name', () => {
    expect(
      utilitiesIn('stroke-width: 3px; [stroke-width:2px] font-family="Raleway" text-align=center'),
    ).toEqual([])
  })

  it('ignores a CSS value in a style prop', () => {
    expect(
      utilitiesIn("<div style={{ boxSizing: 'border-box', verticalAlign: 'text-top' }} />"),
    ).toEqual([])
  })

  /** A class held as an object value is still a class, so `: '` is not CSS. */
  it('flags a dead token in a variant map', () => {
    expect(utilitiesIn("const styles = { error: 'bg-error-light text-error-light' }")).toEqual([
      'bg-error-light',
      'text-error-light',
    ])
  })

  /**
   * `source(none)` turns a harmless failure — extra CSS ships — into a silent one: a directory
   * outside the scan set compiles no classes at all. `.claude` is ignored because a worktree there
   * is a second checkout `globSync` walks and `.gitignore` does not stop. The literal is matched
   * anywhere in the file, so rename a parameter called `className` rather than widen the set.
   */
  it('scans every directory whose .ts/.tsx authors a className', () => {
    // An exported SVG is outside the bound: it can carry Illustrator's `class="cls-N"` and style
    // those itself, so it needs no `@source` line.
    const ignored = new Set(['node_modules', 'dist', 'build', '.git', '.claude'])
    const roots = readdirSync(repoRoot, { withFileTypes: true })
      .filter((entry) => !entry.isDirectory() || !ignored.has(entry.name))
      .map((entry) => (entry.isDirectory() ? `${entry.name}/**/*.{ts,tsx}` : entry.name))

    const authoring = roots.filter((pattern) =>
      globSync(pattern, { cwd: repoRoot })
        .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
        .some((file) => readSource(join(repoRoot, file)).includes('className')),
    )

    expect(authoring.filter((pattern) => !SCANNED_DIRS.includes(pattern.split('/')[0]))).toEqual([])
  })

  /**
   * Stories are in scope, unlike in the other guards: Storybook renders them, and
   * two of #176's four call sites were stories. Specs are not: the obvious way
   * to test this bug is a fixture spelling a dead class, and the component a
   * spec covers is scanned on its own, so no call site goes unchecked.
   */
  it.each(SCANNED_DIRS)('declares every token the utilities in %s name', (dir) => {
    const files = globSync(`${dir}/**/*.{ts,tsx}`, { cwd: repoRoot }).filter(
      (file) => !/\.test\.tsx?$/.test(file),
    )

    expect(files.length).toBeGreaterThan(0)

    const offences = files.flatMap((file) => {
      const source = readSource(join(repoRoot, file))

      return findDeadUtilities(source).map(
        ({ utility, index }) => `${file}:${lineAt(source, index)} — ${utility}`,
      )
    })

    expect(offences).toEqual([])
  })
})
