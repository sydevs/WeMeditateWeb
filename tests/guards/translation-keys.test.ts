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
 * `lib/i18n/a11y/en.json` drifts the same two ways, and nothing upstream
 * sweeps it, so both families are checked here against one scan of the call
 * sites. That one scan serves two directions with opposite tolerances: a key
 * it misses asks for a deletion, and a string it wrongly takes for a key asks
 * for a declaration. It is scoped to a `t()` call's first argument for the
 * second reason, and searches the whole of it for the first.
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
import a11yContext from '@/lib/i18n/a11y/context.json'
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
 * Taken from `context.json` rather than flattened out of `en.json`, because a
 * translator note is written per key and a plural family gets one note, so this
 * file already holds the family by its base — the spelling `t()` takes with a
 * `count`. `a11y.test.ts` pins it to English's own keys, so one collapse serves
 * both, and no second plural strip can drift from `StripPlural`'s.
 */
const DECLARED_A11Y = Object.entries(a11yContext).flatMap(([tab, group]) =>
  Object.keys(group).map((key) => `${tab}.a11y.${key}`),
)

/** Every key the app reaches, by literal or by table. */
const READ = new Set<string>([...QUOTED.map(({ key }) => key), ...TABLED])

/**
 * Screen-reader keys a branch in flight reads, which no scan of `main` can see.
 *
 * `TABLED` above names what the scan cannot follow; this names what it cannot
 * reach. Deleting one of these would take every locale file with it and break the
 * branch that reads it, so each is held against the work that lands it. The
 * second test below is the expiry: an entry fails once the app reads its key.
 */
const HELD: Record<string, string> = {}

/**
 * Visible keys nothing reads since the design was removed ahead of the
 * redesign (#404), kept declared on purpose.
 *
 * A screen-reader key's words live in this repo, so deleting one loses nothing
 * `git` cannot return. A visible key's words live in SahajCloud, and its save
 * hook drops a stored value for a key the schema no longer declares
 * (`onlyDeltas`, sydevs/SahajCloud#1377). Nobody has shown that an editor's
 * wording survives a key leaving this file and coming back, so these stay
 * until the redesign (#403) either reads each one again or decides it is gone.
 * The second test below is the expiry: an entry fails once the app reads its
 * key, or once the key is no longer declared.
 */
const HELD_DECLARED = new Set([
  'common.general.show_more',
  'navigation.featured_caption',
  'discover.general.title',
  'discover.general.subtitle',
  'article.general.written_by',
  'article.general.name_with_country',
  'article.general.meditating_years',
  'article.general.reading_time',
  'article.general.about_the_author',
  'article.general.filter_all',
  'location.general.search_placeholder',
  'location.general.change',
  'location.general.getting_coordinates',
  'location.general.searching',
  'location.general.type_to_search',
  'location.general.no_results',
  'location.general.suggestions_failed',
  'location.general.coordinates_failed',
  'location.general.nearby',
  'location.general.getting_location',
  'location.general.current_location',
  'location.general.geolocation_unsupported',
  'location.general.permission_denied',
  'location.general.position_unavailable',
  'location.general.timed_out',
  'location.general.location_failed',
  'blocks.general.chakras',
  'blocks.general.channels',
  'blocks.general.learn_more',
  'blocks.general.hours',
  'blocks.general.minutes',
  'blocks.general.seconds',
])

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
    // 20 files today: the design's own call sites went with it (#404).
    expect(new Set(QUOTED.map(({ file }) => file)).size).toBeGreaterThan(10)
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
    // copy, and it leaves the file that declares it. The two lists above are
    // the only exceptions, and each says what ends it.
    const unread = [
      ...DECLARED.map(({ key }) => key).filter((key) => !READ.has(key) && !HELD_DECLARED.has(key)),
      ...DECLARED_A11Y.filter((key) => !READ.has(key) && !(key in HELD)),
    ]

    expect(unread).toEqual([])
  })

  it('holds no exception the app reads or no longer declares', () => {
    const declared = new Set(DECLARED.map(({ key }) => key))
    const stale = [
      ...Object.keys(HELD).filter((key) => READ.has(key) || !DECLARED_A11Y.includes(key)),
      ...[...HELD_DECLARED].filter((key) => READ.has(key) || !declared.has(key)),
    ]

    expect(stale).toEqual([])
  })

  it('names a screen-reader plural family by its base key', () => {
    // `t()` takes a plural key with a `count`, never its `_one` form. A family
    // listed by its forms would be keys nothing can read, and the test above
    // would ask for the deletion of copy the site renders. No family is
    // declared today, so this holds the next one to the base spelling.
    expect(DECLARED_A11Y.filter((key) => /_(zero|one|two|few|many|other)$/.test(key))).toEqual([])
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
