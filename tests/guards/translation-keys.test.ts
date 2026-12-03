/**
 * The declaration and the call sites must name the same keys.
 *
 * `lib/i18n/schema.json` is the site's own list of the words it needs
 * translated, so it can drift in two directions, and `tsc` catches only one of
 * them. A key a call site asks for but nothing declares is a compile error,
 * because `TranslationKey` derives from the declaration. A key the declaration
 * carries that nothing reads any more is not: it stays in SahajCloud, and a
 * translator keeps paying for a string no page renders.
 *
 * `lib/i18n/a11y/en.json` drifts the same two ways and costs more per key,
 * because every live one is hand-translated into 17 locale files. So both
 * families are checked here, against the one scan of the call sites.
 *
 * This guard also checks that each declared leaf carries the two things a
 * translator needs — English to work from, and a note saying where the words
 * appear.
 *
 * It reads the source rather than importing it, so it covers every call site
 * without rendering anything.
 */

import { describe, it, expect } from 'vitest'
import ts from 'typescript'
import { relative } from 'node:path'
import { lineAt, parse, readSource, repoRoot, sourceFiles, walk } from './_source-scan'
import { enT, type TranslationKey } from '@/lib/i18n/i18n'
import { DECLARED_LEAVES } from '@/lib/i18n/web-translations'
import { EN_A11Y } from '@/lib/i18n/a11y/a11y'
import { ErrorType } from '@/lib/errors/error-type'
import { errorMessageKey, errorTitleKey } from '@/lib/errors/error-keys'
import { PAGE_TAG_KEYS } from '@/lib/content/blocks'
import { RELATED_CONTENT_KEYS } from '@/components/organisms/RelatedContent/RelatedContentLoader'

const SOURCE_GLOBS = [
  'components/**/*.{ts,tsx}',
  'layouts/**/*.{ts,tsx}',
  'pages/**/*.{ts,tsx}',
  'lib/**/*.{ts,tsx}',
  'server/**/*.{ts,tsx}',
  'hooks/**/*.{ts,tsx}',
]

/** The shape of a key path, to tell one from any other string in a `t()` call. */
const KEY_PATH = /^[a-z0-9_]+(?:\.[a-z0-9_]+)+$/i

/** `t(…)` or `t.rich(…)`, whatever the argument turns out to be. */
function isTranslator(expression: ts.LeftHandSideExpression): boolean {
  if (ts.isIdentifier(expression)) return expression.text === 't'

  return (
    ts.isPropertyAccessExpression(expression) &&
    ts.isIdentifier(expression.expression) &&
    expression.expression.text === 't' &&
    expression.name.text === 'rich'
  )
}

/**
 * Every key reached through a lookup table rather than a literal.
 *
 * A key indexed out of a table is invisible to the source scan. Each table
 * here is a `Record<…, TranslationKey>`, so adding one means adding it to this
 * list — and the unread direction below reads it, so an omitted table makes
 * the guard demand the deletion of a key the site does render.
 */
const TABLED: TranslationKey[] = [
  ...Object.values(ErrorType).flatMap((type) => [errorTitleKey(type), errorMessageKey(type)]),
  ...Object.values(PAGE_TAG_KEYS),
  ...Object.values(RELATED_CONTENT_KEYS).flatMap((pair) => [pair.title, pair.loading]),
]

interface CallSite {
  key: string
  file: string
  line: number
}

/**
 * Every key literal a `t()` call names. One scan: it globs and reads 300-odd
 * files.
 *
 * Read from the syntax tree rather than matched off the text, because the key
 * is not always the next token after `t(` — `ColumnCarousel` picks between two
 * by a ternary. A key the scan cannot see is a key the unread direction below
 * asks to delete, so the whole argument is searched.
 */
const QUOTED: CallSite[] = sourceFiles(SOURCE_GLOBS).flatMap((path) => {
  const file = relative(repoRoot, path)
  const source = readSource(path)
  const sites: CallSite[] = []

  walk(parse(source), (node) => {
    if (!ts.isCallExpression(node) || !isTranslator(node.expression)) return

    const [key] = node.arguments

    if (key) {
      walk(key, (inner) => {
        if (ts.isStringLiteral(inner) && KEY_PATH.test(inner.text)) {
          sites.push({ key: inner.text, file, line: lineAt(source, inner.getStart()) })
        }
      })
    }
  })

  return sites
})

/** Every declared key, dotted, beside the leaf it came from. */
const DECLARED = DECLARED_LEAVES.map(({ path, node }) => ({ key: path.join('.'), node }))

/**
 * Every screen-reader key, spelled the way a call site passes it.
 *
 * The suffix strip is `StripPlural`'s from `web-translations.ts`, which is what
 * makes `TranslationKey` accept a plural family by its base alone. Strip a
 * different set here and the guard asks for a key `t()` would refuse.
 */
const A11Y_PLURAL = /_(one|few|many|other)$/

const DECLARED_A11Y = [
  ...new Set(
    Object.entries(EN_A11Y).flatMap(([tab, group]) =>
      Object.keys(group).map((key) => `${tab}.a11y.${key.replace(A11Y_PLURAL, '')}`),
    ),
  ),
]

/** Every key the app reaches, by literal or by table. */
const READ = new Set<string>([...QUOTED.map(({ key }) => key), ...TABLED])

/**
 * Keys nothing on `main` reads yet, each against the work that will.
 *
 * A screen-reader key is deleted outright rather than swept, so dropping one a
 * branch already reads throws away 17 hand-translations and buys them again on
 * merge. An entry leaves when its work lands, and the second test below is what
 * makes that happen: it fails on an entry the app has started reading.
 */
const HELD: Record<string, string> = {
  'common.a11y.show_more_items': 'MasonryGrid reads it on #317',
  'meditation.a11y.finder_region': 'MeditationLibrary reads it on #293',
  'blocks.a11y.next_session': 'LiveSession reads it on #309',
  'media.a11y.progress': "MeditationPlayer's seek handle takes it on sydevs/SahajCloud#1222",
}

/**
 * True when the key resolves to real copy.
 *
 * This asks the runtime accessor rather than re-walking the declaration, so
 * the guard cannot drift from what `createT` actually does — including its
 * plural-family fallback, which `count` exercises. `createT` returns the
 * key path itself when it finds nothing, which is the failure being
 * detected.
 */
function resolves(key: string): boolean {
  return enT(key as TranslationKey, { count: 1 }) !== key
}

const isBlank = (value: unknown) => typeof value !== 'string' || value.trim() === ''

describe('translation keys', () => {
  it('finds call sites to check (the guard is not silently empty)', () => {
    expect(new Set(QUOTED.map(({ file }) => file)).size).toBeGreaterThan(20)
  })

  it('every t() and t.rich() key resolves to declared copy', () => {
    const missing = QUOTED.filter(({ key }) => !resolves(key)).map(
      ({ key, file, line }) => `${file}:${line} → ${key}`,
    )

    expect(missing).toEqual([])
  })

  it('every key reached through a lookup table resolves', () => {
    expect(TABLED.filter((key) => !resolves(key))).toEqual([])
  })

  it('every declared and screen-reader key is read somewhere', () => {
    // The other direction: a key no call site and no table reaches is dead
    // copy. Drop a declared key from `schema.json`, and SahajCloud sweeps it at
    // the next sync — it keeps the swept translations, so re-declaring the key
    // brings them back. A screen-reader key is deleted outright instead, from
    // `en.json`, `context.json` and every locale file.
    const declared = [...DECLARED.map(({ key }) => key), ...DECLARED_A11Y]

    expect(declared.filter((key) => !READ.has(key) && !(key in HELD))).toEqual([])
  })

  it('holds no exception for a key the app reads', () => {
    expect(Object.keys(HELD).filter((key) => READ.has(key))).toEqual([])
  })

  it('names a screen-reader plural family by its base key', () => {
    // A call site passes `common.a11y.show_more_items` with a `count`, never a
    // `_one`. An uncollapsed family would be a key nothing can read, so the
    // test above would ask for the deletion of copy the site renders.
    expect(DECLARED_A11Y).toContain('common.a11y.show_more_items')
    expect(DECLARED_A11Y.filter((key) => A11Y_PLURAL.test(key))).toEqual([])
  })

  it('declares English on every key', () => {
    // Without the English there is no floor for a locale that lacks the key.
    // A plural key's English is a family of forms rather than one string.
    const noEnglish = DECLARED.filter(({ node }) => {
      const forms = typeof node.default === 'object' ? Object.values(node.default) : [node.default]

      return forms.length === 0 || forms.some(isBlank)
    })

    expect(noEnglish.map(({ key }) => key)).toEqual([])
  })

  it('declares a translator note on every key', () => {
    // Without the note a translator is guessing at where the words land.
    const undescribed = DECLARED.filter(({ node }) => isBlank(node.description))

    expect(undescribed.map(({ key }) => key)).toEqual([])
  })

  it('reports a key it cannot resolve', () => {
    // Proves `resolves` actually discriminates — without this, a change to
    // createT's fallback could make the guard pass on everything.
    expect(resolves('common.general.loading')).toBe(true)
    expect(resolves('common.general.no_such_key')).toBe(false)
    expect(resolves('media.a11y.play')).toBe(true)
    expect(resolves('media.a11y.no_such_key')).toBe(false)
  })
})
