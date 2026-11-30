/**
 * The site's declaration of the words it needs translated, and the types and
 * English that fall out of it.
 *
 * `schema.json` beside this file is the whole list, in SahajCloud's schema
 * format: every key the site reads, its English, its translator note, and its
 * limits. A bot copies it to SahajCloud's `wm-web-translations` global on
 * merge (sydevs/claude-workflow#335), so the declaration leads and the backend
 * follows. No *key* waits for the generated `WmWebTranslation` any more: a key
 * added below reaches a call site in the same commit.
 *
 * A *tab* is different, and still checked against the generated types below. A
 * tab is a column upstream, so it cannot be read until SahajCloud's copy
 * deploys.
 *
 * A key's live wording is an editor's, in SahajCloud's admin. The `default`
 * here is the floor `createT` renders when the live locale has no value for
 * the key.
 */

import schema from './schema.json'
import type { WmWebTranslationsSelect } from '@/types/payload/payload-types'
import type { A11yStrings } from './a11y/a11y'

type Properties = (typeof schema)['properties']

/**
 * CLDR plural categories, in the order SahajCloud stores them.
 *
 * It lives here, with the storage shape, because two owners read it: the key
 * expansion below and `pluralize` in `i18n.ts`.
 */
export const PLURAL_SUFFIXES = ['one', 'few', 'many', 'other'] as const

export type PluralSuffix = (typeof PLURAL_SUFFIXES)[number]

/**
 * The storage keys one declared leaf occupies.
 *
 * SahajCloud stores a `plural: true` key expanded into its whole CLDR family,
 * so `meditating_years` arrives as `meditating_years_one` and its siblings.
 */
type StorageKeys<Key extends string, Node> = Node extends { plural: boolean }
  ? `${Key}_${PluralSuffix}`
  : Key

/**
 * One declared group, as a SahajCloud read returns it.
 *
 * A nested group is required, because Payload's own locale fallback gives each
 * non-English locale `fallbackLocale: 'en'` and so returns every group. An
 * individual key stays `string | undefined`: a key declared here but not yet
 * translated anywhere is absent from the read, and `createT` falls back to the
 * `default` beside it.
 */
type GroupValue<Props> = {
  [Key in keyof Props as StorageKeys<Key & string, Props[Key]>]: Props[Key] extends {
    properties: infer Nested
  }
    ? GroupValue<Nested>
    : string | undefined
}

/** What the `wm-web-translations` read returns. */
export type SahajCloudWebTranslations = GroupValue<Properties>

type TranslationTab = keyof Properties

/**
 * The groups the `wm-web-translations` read names.
 *
 * The client gate 400s a global read carrying no `select`, so the query names
 * every declared tab. Both type checks are load-bearing: `Record<TranslationTab,
 * true>` fails on a tab the declaration gained or lost, and the generated
 * `WmWebTranslationsSelect` fails on one SahajCloud's global does not have yet
 * — which would otherwise read as an empty global and degrade the whole site to
 * English.
 */
export const WEB_TRANSLATIONS_SELECT: Record<TranslationTab, true> = {
  common: true,
  navigation: true,
  footer: true,
  errors: true,
  discover: true,
  article: true,
  meditation: true,
  lecture: true,
  map: true,
  forms: true,
  media: true,
  location: true,
  blocks: true,
} satisfies WmWebTranslationsSelect<true>

/**
 * Every string the site renders: the declared tabs, each with its `a11y` group
 * mounted from `lib/i18n/a11y/` (`withA11y`).
 */
export type WebTranslations = {
  [Tab in keyof SahajCloudWebTranslations]: SahajCloudWebTranslations[Tab] &
    (Tab extends keyof A11yStrings ? { a11y: A11yStrings[Tab] } : unknown)
}

// --- Key paths ---

/** `show_more_items_one` → `show_more_items`; a non-plural key is unchanged. */
type StripPlural<Key extends string> = Key extends `${infer Base}_${PluralSuffix}` ? Base : Key

/**
 * Every addressable key path the declaration carries.
 *
 * A plural family collapses to its base — `article.general.meditating_years`,
 * never `…_one` — because that is the key a call site passes with a `count`.
 */
type DeclaredKey<Props, Prefix extends string> = {
  [Key in keyof Props]: Props[Key] extends { properties: infer Nested }
    ? DeclaredKey<Nested, `${Prefix}${Key & string}.`>
    : `${Prefix}${Key & string}`
}[keyof Props]

/** The screen-reader paths, which this repo owns and SahajCloud never declares. */
type A11yKey = {
  [Tab in keyof A11yStrings]: `${Tab & string}.a11y.${StripPlural<keyof A11yStrings[Tab] & string>}`
}[keyof A11yStrings]

/**
 * Every key `t()` accepts: the declaration's, and the screen-reader files'.
 *
 * A key removed from `schema.json` becomes a compile error at every call site,
 * which is what makes the declaration safe to prune.
 */
export type TranslationKey = DeclaredKey<Properties, ''> | A11yKey

// --- The declared leaves ---

/** A node of the declaration: a group where it has `properties`, else a leaf. */
interface DeclaredNode {
  properties?: Record<string, DeclaredNode>
  plural?: boolean
  default?: string | Record<string, string>
  description?: string
}

export interface DeclaredLeaf {
  /** The declared key's segments, leaf name last. */
  path: readonly string[]
  node: DeclaredNode
}

function collectLeaves(
  properties: Record<string, DeclaredNode>,
  path: readonly string[],
): DeclaredLeaf[] {
  return Object.entries(properties).flatMap(([name, node]) =>
    node.properties
      ? collectLeaves(node.properties, [...path, name])
      : [{ path: [...path, name], node }],
  )
}

/**
 * Every declared leaf, flattened.
 *
 * One definition of what a leaf is, read by the English build below and by
 * `tests/guards/translation-keys.test.ts`. A second walk in the guard that
 * checks this file is a guard that can stop covering a node shape without
 * failing.
 */
export const DECLARED_LEAVES: readonly DeclaredLeaf[] = collectLeaves(
  schema.properties as Record<string, DeclaredNode>,
  [],
)

/**
 * The declared English, in the shape a SahajCloud read returns it.
 *
 * Deriving it rather than committing a second copy of the English is what
 * keeps the two from drifting: there is no mirror file to re-sync, and a
 * reworded `default` reaches the tests and Ladle in the same commit.
 */
function englishFromDeclaration(): SahajCloudWebTranslations {
  const out: Record<string, unknown> = {}

  for (const { path, node } of DECLARED_LEAVES) {
    let group = out

    for (const segment of path.slice(0, -1)) {
      group[segment] ??= {}
      group = group[segment] as Record<string, unknown>
    }

    const name = path[path.length - 1]

    if (node.plural === true) {
      if (typeof node.default === 'object') {
        for (const [category, form] of Object.entries(node.default)) {
          group[`${name}_${category}`] = form
        }
      }
      continue
    }

    if (typeof node.default === 'string') group[name] = node.default
  }

  return out as SahajCloudWebTranslations
}

/** The declared English, used as the fallback for every locale. */
export const EN_WEB_TRANSLATIONS = englishFromDeclaration()
