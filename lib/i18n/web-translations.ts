/**
 * The site's declaration of the words it needs translated, and the types and
 * English that fall out of it.
 *
 * `schema.json` beside this file is the whole list, in SahajCloud's schema
 * format: every key the site reads, its English, its translator note, and its
 * limits. A bot copies it to SahajCloud's `wm-web-translations` global on
 * merge (sydevs/claude-workflow#335), so the declaration leads and the backend
 * follows. Nothing here reads the generated `WmWebTranslation`: a key added
 * below must reach a call site in the same commit, not wait for SahajCloud's
 * types to come back round.
 *
 * A key's live wording is an editor's, in SahajCloud's admin. The `default`
 * here is the floor `createT` renders when the live locale has no value for
 * the key.
 */

import schema from './schema.json'
import type { A11yStrings } from './a11y/a11y'

/** The declaration, for the guards that check it against the call sites. */
export const WEB_TRANSLATIONS_SCHEMA = schema

type Declaration = typeof schema

type Properties = Declaration['properties']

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
type StorageKeys<Key extends string, Node> = Node extends { properties: unknown }
  ? Key
  : Node extends { plural: boolean }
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

/** Every tab the declaration carries. */
export type TranslationTab = keyof Properties

/**
 * The groups the `wm-web-translations` read names.
 *
 * The client gate 400s a global read carrying no `select`, so the query names
 * every declared tab — from the declaration itself, so the query and the type
 * cannot disagree.
 */
export const WEB_TRANSLATIONS_SELECT = Object.fromEntries(
  Object.keys(schema.properties).map((tab) => [tab, true]),
) as Record<TranslationTab, true>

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

// --- The declared English ---

/** A leaf as the declaration spells it. */
interface DeclaredLeaf {
  plural?: boolean
  /** A plain key's English, or a plural key's family of forms. */
  default?: string | Record<string, string>
}

/** A node that nests, as the declaration spells it. */
interface DeclaredGroup {
  properties?: Record<string, DeclaredGroup & DeclaredLeaf>
}

/**
 * The declared English, in the shape a SahajCloud read returns it.
 *
 * Walking the declaration rather than committing a second copy of the English
 * is what keeps the two from drifting: there is no mirror file to re-sync, and
 * a reworded `default` reaches the tests and Ladle in the same commit.
 */
function englishFrom(properties: Record<string, DeclaredGroup & DeclaredLeaf>): object {
  const out: Record<string, unknown> = {}

  for (const [key, node] of Object.entries(properties)) {
    if (node.properties) {
      out[key] = englishFrom(node.properties)
      continue
    }

    if (node.plural === true) {
      if (node.default !== null && typeof node.default === 'object') {
        for (const [category, form] of Object.entries(node.default)) {
          out[`${key}_${category}`] = form
        }
      }
      continue
    }

    if (typeof node.default === 'string') out[key] = node.default
  }

  return out
}

/** The declared English, used as the fallback for every locale. */
export const EN_WEB_TRANSLATIONS = englishFrom(
  schema.properties as Record<string, DeclaredGroup & DeclaredLeaf>,
) as SahajCloudWebTranslations
