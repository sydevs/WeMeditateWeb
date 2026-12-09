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
 * SahajAtlasWeb's `src/config/i18n-options.ts` also uses, so a string renders
 * the same in the atlas and on the site. SahajCloud's emails do not share them
 * yet — they still render through `emailStrings.ts`, and join these delimiters
 * in sydevs/SahajCloud#1320. The fallback differs from the atlas's on purpose:
 * a key the locale has no copy for falls to the declared English, and only a
 * key nothing declares shows its path.
 */

import i18next, { type PostProcessorModule } from 'i18next'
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
 * The language tag the declared English is resourced under.
 *
 * A private-use subtag, so an English page's live copy and the floor stay two
 * separate languages in one fallback chain: `fallbackLng: 'en'` would resource
 * both under `en` and leave an English page with no floor at all. `Intl` reads
 * the subtag as English regardless, which is what makes the floor pick
 * English's plural form — French selects `one` for 2, and would otherwise
 * render "year" for two years.
 */
const FLOOR_LANGUAGE = 'en-x-declared'

/**
 * Builds the accessor for one locale's translations.
 *
 * A key the locale has no copy for renders the English declared beside it in
 * `lib/i18n/schema.json`, so a key can reach a call site before SahajCloud has
 * it and a half-translated locale shows words rather than a key path. The
 * declared English is the chain's second language rather than a second
 * instance, because i18next picks a plural form by the language it resolved
 * the key in, not by `lng`. Only a key nothing declares resolves to its own
 * path, which is a gap visible in the page; in development that case also
 * warns.
 *
 * A plural family is read by its base key with a `count`: i18next picks
 * `<key>_<category>` by the locale's `Intl.PluralRules`, then `<key>_other`.
 */
export function createT(
  translations: WebTranslations,
  locale: Locale,
  options: {
    /** Runs on every resolved string, given the key it resolved from (`postProcessPassResolved`). */
    postProcess?: PostProcessorModule
  } = {},
): TFunction {
  const instance = i18next.createInstance()

  if (options.postProcess) instance.use(options.postProcess)

  void instance.init({
    ...(options.postProcess && {
      postProcess: [options.postProcess.name],
      postProcessPassResolved: true,
    }),
    lng: locale,
    fallbackLng: FLOOR_LANGUAGE,
    initAsync: false,
    resources: {
      [locale]: { translation: translations },
      [FLOOR_LANGUAGE]: { translation: EN_TRANSLATIONS },
    },
    returnEmptyString: false,
    // Only a key no language in the chain carries reaches the handler, so the
    // floor's own coverage stays silent. A plural family arrives one call per
    // candidate suffix, never as the base key.
    saveMissing: import.meta.env?.DEV === true,
    missingKeyHandler: (_languages, _namespace, key) => {
      console.warn(`[i18n] missing translation "${key}" for locale "${locale}"`)
    },
    interpolation: {
      // React escapes what it renders.
      escapeValue: false,
      prefix: '%{',
      suffix: '}',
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

/** The accessor bound to the declared English. */
export const enT = getT(EN_TRANSLATIONS, 'en')

/** As much of a `pageContext` as a translation accessor needs. */
type TranslationsPageContext = { locale?: Locale; translations?: unknown } | null | undefined

/**
 * A `pageContext`'s locale and translations with the fallbacks applied, so
 * that pair is written once.
 *
 * There is no `pageContext` outside a Vike app — Ladle, a unit test rendering
 * a component bare — and `pages/+onBeforeRender.ts` leaves `translations`
 * unset when the SahajCloud read fails. Both land on the declared English.
 *
 * `lib/live-preview/translations.tsx` reads it too: the preview session builds
 * its own accessor over the same base rather than through `getT`.
 */
export function pageContextStrings(pageContext: TranslationsPageContext): {
  locale: Locale
  translations: WebTranslations
} {
  return {
    locale: pageContext?.locale ?? DEFAULT_LOCALE,
    translations: (pageContext?.translations as WebTranslations | undefined) ?? EN_TRANSLATIONS,
  }
}

/**
 * The accessor for a `pageContext` held directly, rather than through a hook.
 *
 * `lib/seo/head-settings.ts` composes the `<title>` and the description from a
 * plain vike setting, where no hook may be called. It lives here, beside
 * `getT`, so `hooks/` holds only hooks.
 */
export function pageContextT(pageContext: TranslationsPageContext): TFunction {
  const { locale, translations } = pageContextStrings(pageContext)

  return getT(translations, locale)
}
