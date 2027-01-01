/**
 * The locale codes SahajCloud defines, and the few rules every side of the
 * site reads them by.
 */

import type { Locale } from '@/types/sahajcloud'

/**
 * Every locale SahajCloud defines, as a lookup. Derived from `Locale`, so a locale added upstream
 * is a compile error here until it is listed. This is the set of codes that may appear as a URL
 * prefix, not the set the site offers — that is `WebConfig.availableLocales`.
 */
const KNOWN_LOCALES: Record<Locale, true> = {
  en: true,
  es: true,
  de: true,
  it: true,
  fr: true,
  ru: true,
  ro: true,
  cs: true,
  uk: true,
  el: true,
  hy: true,
  pl: true,
  'pt-BR': true,
  fa: true,
  bg: true,
  tr: true,
  'en-AU': true,
  hu: true,
  nl: true,
  kn: true,
  fi: true,
}

/** Every known locale code, as an array. */
export const LOCALES = Object.keys(KNOWN_LOCALES) as Locale[]

/** Narrows an arbitrary string to a known locale code. */
export function isLocale(value: string): value is Locale {
  return Object.prototype.hasOwnProperty.call(KNOWN_LOCALES, value)
}

/** The locale every other one falls back to. Always offered. */
export const DEFAULT_LOCALE: Locale = 'en'

/**
 * The locales the site offers, from the list `wm-web-config` stores. English is always one, which
 * SahajCloud requires of any list it saves; only an unconfigured global lacks it. An address with
 * no translation redirects there.
 */
export function offeredLocales(stored: readonly string[] | null | undefined): Locale[] {
  const known = (stored ?? []).filter(isLocale)

  return known.includes(DEFAULT_LOCALE) ? known : [DEFAULT_LOCALE, ...known]
}

/** `locale` where the site offers it, otherwise {@link DEFAULT_LOCALE}, which it always does. */
export function offeredOrDefault(locale: Locale, offered: readonly Locale[]): Locale {
  return offered.includes(locale) ? locale : DEFAULT_LOCALE
}

/** Accepts only a locale SahajCloud defines. Anything else reads as {@link DEFAULT_LOCALE}. */
export function parseLocale(raw: string | undefined): Locale {
  return raw && isLocale(raw) ? raw : DEFAULT_LOCALE
}

/**
 * Text direction for a locale, for `<html dir>`. ⚠ Server only: not every browser's `Intl` answers
 * this, and one answering neither spelling reads as `ltr`.
 */
export function localeDirection(locale: Locale): 'ltr' | 'rtl' {
  // TC39 renamed the `textInfo` getter to `getTextInfo()` while Intl Locale Info was standardising,
  // so a runtime ships one or the other: Node 22 the getter, workerd the method. `+htmlAttributes`
  // calls this on every render, and nothing in the build pins a floor that would catch the gap.
  const info: { getTextInfo?: () => Intl.TextInfo; textInfo?: Intl.TextInfo } = new Intl.Locale(
    locale,
  )
  const { direction } = info.getTextInfo?.() ?? info.textInfo ?? {}

  return direction === 'rtl' ? 'rtl' : 'ltr'
}
