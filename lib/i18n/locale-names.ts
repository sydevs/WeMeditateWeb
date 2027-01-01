/**
 * Language names, from the platform rather than SahajCloud.
 *
 * A language's own name for itself — its endonym — is not a translated
 * string: "Deutsch" is Deutsch in every UI language. `Intl.DisplayNames`
 * knows them all, so these never became SahajCloud keys (SahajCloud #707,
 * "Excluded").
 */

import type { Locale } from '@/types/sahajcloud'

/** `Intl.DisplayNames` per locale: expensive to construct, and `languageName` reads per render. */
const LANGUAGE_NAMES = new Map<Locale, Intl.DisplayNames>()

/**
 * A language's name in `locale`, lower-case where that language writes it so, as it reads inside a
 * sentence or a list. Falls back to the raw code where it is malformed or has no name. ⚠ A runtime
 * with no data for `locale` answers in its own language instead, as Chrome does for Armenian.
 */
export function languageName(code: string, locale: Locale): string {
  try {
    let names = LANGUAGE_NAMES.get(locale)

    if (!names) {
      names = new Intl.DisplayNames([locale], { type: 'language' })
      LANGUAGE_NAMES.set(locale, names)
    }

    return names.of(code) ?? code
  } catch {
    return code
  }
}

/** The finished endonym per locale: a constant for its locale, and the chrome maps over the set. */
const ENDONYMS = new Map<Locale, string>()

/**
 * The language's name in itself, capitalised by its own rules: Turkish `i` uppercases to `İ`, not
 * `I`. A raw code stays as it is, which is still a usable picker entry.
 */
export function localeEndonym(locale: Locale): string {
  const cached = ENDONYMS.get(locale)

  if (cached) return cached

  const name = languageName(locale, locale)
  const endonym = name === locale ? name : name.charAt(0).toLocaleUpperCase(locale) + name.slice(1)

  ENDONYMS.set(locale, endonym)

  return endonym
}

/** `Intl.ListFormat` per locale, for the same reason. */
const LIST_FORMATS = new Map<Locale, Intl.ListFormat>()

/**
 * Joins a list the way the locale joins one — a comma is not universal,
 * and the final conjunction differs by language.
 */
export function formatList(items: string[], locale: Locale): string {
  let formatter = LIST_FORMATS.get(locale)

  if (!formatter) {
    formatter = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' })
    LIST_FORMATS.set(locale, formatter)
  }

  return formatter.format(items)
}
