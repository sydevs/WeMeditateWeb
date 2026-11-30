/**
 * The translation accessor.
 *
 * Every UI string a visitor sees comes from the SahajCloud `wm-web-translations`
 * global; every string only a screen reader speaks comes from `lib/i18n/a11y/`,
 * mounted at `<tab>.a11y`. Both arrive together in `pageContext.translations`,
 * and this module turns that object into `t('tab.sub.key', params)`.
 *
 * English is not special here. It is the SahajCloud `en` locale, mirrored into
 * `lib/i18n/translations.en.json` by `pnpm sync:translations` for tests, Ladle,
 * and the SahajCloud-unreachable last resort, plus the English screen-reader file.
 *
 * Lookup, `%{name}` interpolation and plural selection are i18next's, with
 * the `%{`/`}` delimiters and `_one`/`_few`/`_many`/`_other` keys that
 * SahajAtlasWeb's `src/config/i18n-options.ts` and SahajCloud's
 * `src/lib/translations/translator.ts` also use, so a string renders the same
 * in an email, in the atlas and on the site. The fallback options differ from
 * the atlas's on purpose: here a gap shows its key path, never English.
 */

import i18next from 'i18next'
import type { ReactNode } from 'react'
import { type Locale } from '@/types/sahajcloud'
import { DEFAULT_LOCALE } from './locales'
import { type WebTranslations } from './web-translations'
import { EN_A11Y, withA11y } from './a11y/a11y'
import snapshot from './translations.en.json'

/**
 * The committed English snapshot with the English screen-reader strings, used when
 * the SahajCloud read fails and as the fixture for tests and Ladle. The snapshot is
 * generated — see `scripts/sync-translations.mjs`.
 */
export const EN_TRANSLATIONS = withA11y<WebTranslations>(snapshot, EN_A11Y)

/** CLDR plural categories SahajCloud stores a plural key under. */
type PluralSuffix = 'one' | 'few' | 'many' | 'other'

/** Values substituted into a string's `%{name}` placeholders. */
export type TranslationParams = Record<string, string | number>

// --- Key paths ---

/**
 * Every addressable key path, derived from the SahajCloud shape.
 *
 * A nested tab contributes `tab.sub.key`, a flat tab (`navigation`,
 * `footer`) contributes `tab.key`. A plural family collapses to its base:
 * `media.general.duration_minutes`, never `…_one`. A key removed upstream
 * becomes a compile error at every call site after `pnpm types:cms`.
 */
export type TranslationKey = {
  [Tab in keyof WebTranslations]: WebTranslations[Tab] extends Record<string, unknown>
    ? {
        [Sub in keyof WebTranslations[Tab]]: WebTranslations[Tab][Sub] extends string | undefined
          ? `${Tab & string}.${StripPlural<Sub & string>}`
          : {
              [
                Key in keyof WebTranslations[Tab][Sub]
              ]: `${Tab & string}.${Sub & string}.${StripPlural<Key & string>}`
            }[keyof WebTranslations[Tab][Sub]]
      }[keyof WebTranslations[Tab]]
    : never
}[keyof WebTranslations]

/** `show_more_items_one` → `show_more_items`; a non-plural key is unchanged. */
type StripPlural<K extends string> = K extends `${infer Base}_${PluralSuffix}` ? Base : K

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
 * Builds the accessor for one locale's translations.
 *
 * A plural family is read by its base key with a `count`: i18next picks
 * `<key>_<category>` by the locale's `Intl.PluralRules`, then `<key>_other`.
 * A missing or blank key resolves to its own key path, so a gap is visible in
 * the page instead of rendering as a blank. In development it also warns.
 */
export function createT(translations: WebTranslations, locale: Locale): TFunction {
  const instance = i18next.createInstance()

  void instance.init({
    lng: locale,
    fallbackLng: false,
    initAsync: false,
    resources: { [locale]: { translation: translations } },
    returnEmptyString: false,
    interpolation: {
      // React escapes what it renders.
      escapeValue: false,
      prefix: '%{',
      suffix: '}',
    },
    saveMissing: Boolean(import.meta.env?.DEV),
    saveMissingPlurals: false,
    missingKeyHandler: (_languages, _namespace, key) => {
      console.warn(`[i18n] missing translation "${key}" for locale "${locale}"`)
    },
  })

  const lookup = (key: TranslationKey, params: TranslationParams = {}): string =>
    instance.t(String(key), {
      // Under `replace`, a placeholder named like an i18next option (`ns`, `lng`, `context`) is text.
      replace: params,
      ...(typeof params.count === 'number' && { count: params.count }),
    })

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

/** The accessor bound to the committed English snapshot. */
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
