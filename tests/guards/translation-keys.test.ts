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
 * So this guard checks both, and it checks that each declared leaf carries the
 * two things a translator needs — English to work from, and a note saying
 * where the words appear.
 *
 * It reads the source rather than importing it, so it covers every call site
 * without rendering anything.
 */

import { describe, it, expect } from 'vitest'
import { relative } from 'node:path'
import { lineAt, readSource, repoRoot, sourceFiles } from './_source-scan'
import { enT, type TranslationKey } from '@/lib/i18n/i18n'
import { WEB_TRANSLATIONS_SCHEMA } from '@/lib/i18n/web-translations'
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

/** `t('a.b.c')` and `t.rich('a.b.c')`, single or double quoted. */
const CALL_PATTERN = /\bt(?:\.rich)?\(\s*(['"])([a-z0-9_]+(?:\.[a-z0-9_]+)+)\1/gi

/**
 * Every key reached through a lookup table rather than a literal.
 *
 * A key indexed out of a table is invisible to the source scan. Each table
 * here is a `Record<…, TranslationKey>`, so adding one means adding it to this
 * list — and both directions below read it, so a table is what keeps a key
 * nothing quotes declared.
 */
const TABLED: TranslationKey[] = [
  ...Object.values(ErrorType).flatMap((type) => [errorTitleKey(type), errorMessageKey(type)]),
  ...Object.values(PAGE_TAG_KEYS),
  ...Object.values(RELATED_CONTENT_KEYS).flatMap((pair) => [pair.title, pair.loading]),
]

interface Leaf {
  key: string
  default?: unknown
  description?: unknown
}

/** Every declared leaf, by its dotted key path. */
function declaredLeaves(): Leaf[] {
  const out: Leaf[] = []

  const walk = (node: { properties?: Record<string, Record<string, unknown>> }, path: string[]) => {
    for (const [name, child] of Object.entries(node.properties ?? {})) {
      if (child.properties) {
        walk(child as { properties: Record<string, Record<string, unknown>> }, [...path, name])
        continue
      }

      out.push({ key: [...path, name].join('.'), ...child })
    }
  }

  walk(WEB_TRANSLATIONS_SCHEMA, [])

  return out
}

/** Every `t('…')` literal in the app, with the file and line it sits on. */
function quotedKeys(): { key: string; where: string }[] {
  const out: { key: string; where: string }[] = []

  for (const file of sourceFiles(SOURCE_GLOBS)) {
    const source = readSource(file)

    CALL_PATTERN.lastIndex = 0
    for (let match = CALL_PATTERN.exec(source); match; match = CALL_PATTERN.exec(source)) {
      out.push({
        key: match[2],
        where: `${relative(repoRoot, file)}:${lineAt(source, match.index)}`,
      })
    }
  }

  return out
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

describe('translation keys', () => {
  it('finds call sites to check (the guard is not silently empty)', () => {
    const files = new Set(quotedKeys().map(({ where }) => where.split(':')[0]))

    expect(files.size).toBeGreaterThan(20)
  })

  it('every t() and t.rich() key resolves to declared copy', () => {
    const missing = quotedKeys()
      .filter(({ key }) => !resolves(key))
      .map(({ key, where }) => `${where} → ${key}`)

    expect(missing).toEqual([])
  })

  it('every key reached through a lookup table resolves', () => {
    expect(TABLED.filter((key) => !resolves(key))).toEqual([])
  })

  it('every declared key is read somewhere', () => {
    // The other direction: a key no call site and no table reaches is dead
    // copy. Leave it out of the declaration, and SahajCloud sweeps it at the
    // next sync — it keeps the swept translations, so re-declaring the key
    // brings them back.
    const read = new Set<string>([...quotedKeys().map(({ key }) => key), ...TABLED])
    const unread = declaredLeaves()
      .map(({ key }) => key)
      .filter((key) => !read.has(key))

    expect(unread).toEqual([])
  })

  it('declares English and a translator note on every key', () => {
    // Without the English there is no floor for a locale that lacks the key,
    // and without the note a translator is guessing at where the words land.
    const blank = (value: unknown) => typeof value !== 'string' || value.trim() === ''

    const noEnglish = declaredLeaves()
      // A plural key's English is a family of forms, not one string.
      .filter((leaf) =>
        leaf.default !== null && typeof leaf.default === 'object'
          ? Object.values(leaf.default).some(blank) || Object.keys(leaf.default).length === 0
          : blank(leaf.default),
      )
      .map(({ key }) => key)

    expect(noEnglish).toEqual([])

    expect(
      declaredLeaves()
        .filter((leaf) => blank(leaf.description))
        .map(({ key }) => key),
    ).toEqual([])
  })

  it('reports a key it cannot resolve', () => {
    // Proves `resolves` actually discriminates — without this, a change to
    // createT's fallback could make the guard pass on everything.
    expect(resolves('common.general.loading')).toBe(true)
    expect(resolves('common.general.no_such_key')).toBe(false)
  })
})
