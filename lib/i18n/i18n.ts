/**
 * The translation accessor.
 *
 * Every UI string a visitor sees comes from the SahajCloud `wm-web-translations`
 * global; every string only a screen reader speaks comes from `lib/i18n/a11y/`,
 * mounted at `<tab>.a11y`. Both arrive together in `pageContext.translations`,
 * and this module turns that object into `t('tab.sub.key', params)`.
 *
 * English is not special here. It is the English declared in
 * `lib/i18n/schema.json` beside each key, plus the English screen-reader file.
 *
 * Lookup, `%{name}` interpolation and plural selection are i18next's, with
 * the `%{`/`}` delimiters and `_one`/`_few`/`_many`/`_other` keys that
 * SahajAtlasWeb's `src/config/i18n-options.ts` and SahajCloud's
 * `src/lib/translations/translator.ts` also use, so a string renders the same
 * in an email, in the atlas and on the site. The fallback differs from the
 * atlas's on purpose: a key the locale has no copy for falls to the declared
 * English, and only a key nothing declares shows its path.
 */

import i18next, { type i18n } from 'i18next'
import type { ReactNode } from 'react'
import { type Locale } from '@/types/sahajcloud'
import { DEFAULT_LOCALE } from './locales'
import { EN_WEB_TRANSLATIONS, type TranslationKey, type WebTranslations } from './web-translations'
import { EN_A11Y, withA11y } from './a11y/a11y'

export type { TranslationKey }

/**
 * The declared English with the English screen-reader strings: the floor every
 * locale falls back to, the fixture for tests and Ladle, and what a failed
 * SahajCloud read degrades to.
 */
export const EN_TRANSLATIONS = withA11y<WebTranslations>(EN_WEB_TRANSLATIONS, EN_A11Y)

/** Values substituted into a string's `%{name}` placeholders. */
export type TranslationParams = Record<string, string | number>

// --- createT ---

/**
 * Splits a template into alternating text and placeholder-name parts, for
 * `t.rich`. A capturing group makes `String.split` keep the names, so the
 * odd indices are the placeholders.
 */
const RICH_PLACEHOLDER = /%\{(\w+)\}/

export interface TFunction {
  (key: TranslationKey, params?: TranslationParams): string
  /**
   * Renders a string whose placeholders are React nodes, not text — a link
   * inside a sentence, a name in `<em>`. Text around each placeholder stays
   * translatable, and the nodes keep their markup.
   */
  rich: (key: TranslationKey, nodes: Record<string, ReactNode>) => ReactNode[]
}

/**
 * One instance over one translations object, in one language.
 *
 * The language is the instance's own, so each stage of the lookup below picks
 * its plural form by that language's rules rather than the page's.
 */
function buildInstance(translations: WebTranslations, language: string): i18n {
  const instance = i18next.createInstance()

  void instance.init({
    lng: language,
    // The English floor is a second instance, not i18next's own language
    // fallback, which would select the floor's plural form by `lng`.
    fallbackLng: false,
    initAsync: false,
    resources: { [language]: { translation: translations } },
    returnEmptyString: false,
    interpolation: {
      // React escapes what it renders.
      escapeValue: false,
      prefix: '%{',
      suffix: '}',
    },
  })

  return instance
}

/**
 * What `read` asks for in place of `exists`, which answers `true` for a blank
 * value and for a group key alike.
 */
const NO_COPY = '\u0000no-copy'

/**
 * Resolves one key against one instance, interpolated.
 *
 * `undefined` means that instance carries no copy for the key — absent, blank,
 * or a plural family with no populated form — which is what sends `createT` on
 * to the next source.
 */
function read(instance: i18n, key: string, params: TranslationParams): string | undefined {
  const value = instance.t(key, {
    defaultValue: NO_COPY,
    // Under `replace`, a placeholder named like an i18next option (`ns`, `lng`, `context`) is text.
    replace: params,
    ...(typeof params.count === 'number' && { count: params.count }),
  })

  return value === NO_COPY ? undefined : value
}

/**
 * The declared English, as one instance shared by every accessor.
 *
 * It is the same (translations, language) pair for all of them, and English is
 * what makes the floor pick English's plural form: French selects `one` for 2,
 * and would otherwise render "year" for two years.
 */
const FLOOR = buildInstance(EN_TRANSLATIONS, DEFAULT_LOCALE)

/**
 * Builds the accessor for one locale's translations.
 *
 * A key the locale has no copy for renders the English declared beside it in
 * `lib/i18n/schema.json`, so a key can reach a call site before SahajCloud has
 * it and a half-translated locale shows words rather than a key path. Only a
 * key nothing declares resolves to its own path, which is a gap visible in the
 * page; in development that case also warns once per lookup.
 *
 * A plural family is read by its base key with a `count`: i18next picks
 * `<key>_<category>` by the locale's `Intl.PluralRules`, then `<key>_other`.
 */
export function createT(translations: WebTranslations, locale: Locale): TFunction {
  const instance = buildInstance(translations, locale)

  const lookup = (key: TranslationKey, params: TranslationParams = {}): string => {
    const live = read(instance, String(key), params)

    if (live !== undefined) return live

    const declared = read(FLOOR, String(key), params)

    if (declared !== undefined) return declared

    // i18next's own `saveMissing` would fire on every key the floor covers, so
    // the warning belongs to the lookup rather than to the instance.
    if (import.meta.env?.DEV) {
      console.warn(`[i18n] missing translation "${key}" for locale "${locale}"`)
    }

    return String(key)
  }

  const t = lookup as TFunction

  t.rich = (key, nodes) =>
    lookup(key)
      // Odd indices are the captured placeholder names; even ones are the
      // literal text between them. A name with no node stays as written, so
      // a missing node is visible rather than a silent gap.
      .split(RICH_PLACEHOLDER)
      .map((part, index) => (index % 2 === 0 ? part : part in nodes ? nodes[part] : `%{${part}}`))
      .filter((part) => part !== '')

  return t
}

/**
 * One accessor per (translations, locale) pair.
 *
 * Each accessor is an i18next instance, and `useT()` is called by more than
 * forty components, once per card in a grid. The translations object is
 * stable for a request, so the whole tree shares one accessor. The outer map
 * is weak, so a request's entry goes when its translations do.
 */
const ACCESSORS = new WeakMap<WebTranslations, Map<Locale, TFunction>>()

export function getT(translations: WebTranslations, locale: Locale): TFunction {
  let byLocale = ACCESSORS.get(translations)

  if (!byLocale) {
    byLocale = new Map()
    ACCESSORS.set(translations, byLocale)
  }
  const existing = byLocale.get(locale)

  if (existing) return existing

  const t = createT(translations, locale)

  byLocale.set(locale, t)

  return t
}

/** The accessor bound to the declared English. */
export const enT = getT(EN_TRANSLATIONS, 'en')

/**
 * The accessor for a `pageContext` held directly, rather than through a hook.
 *
 * `lib/seo/head-settings.ts` composes the `<title>` and the description from a
 * plain vike setting, where no hook may be called. It lives here, beside
 * `getT`, so the locale and translations fallbacks are written once and
 * `hooks/` holds only hooks.
 */
export function pageContextT(
  pageContext: { locale?: Locale; translations?: unknown } | null | undefined,
): TFunction {
  const locale: Locale = pageContext?.locale ?? DEFAULT_LOCALE
  const translations: WebTranslations =
    (pageContext?.translations as WebTranslations | undefined) ?? EN_TRANSLATIONS

  return getT(translations, locale)
}
