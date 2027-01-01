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
 * no translation redirects there, and `loadSiteContext` 404s any locale outside this set.
 */
export function offeredLocales(stored: readonly string[] | null | undefined): Locale[] {
  const known = (stored ?? []).filter(isLocale)

  return known.includes(DEFAULT_LOCALE) ? known : [DEFAULT_LOCALE, ...known]
}

/**
 * The locale the site can serve `wanted` in: `wanted` itself where the site offers it, else
 * {@link DEFAULT_LOCALE}. Every route but `/{locale}/map` 404s a locale outside the offered set
 * (`server/site-context.ts`), so an address in one is a dead end rather than a language choice.
 *
 * `offered` is undefined where the caller cannot know the set, and `wanted` then stands.
 */
export function servedLocale(wanted: Locale, offered: readonly Locale[] | undefined): Locale {
  return !offered || offered.includes(wanted) ? wanted : DEFAULT_LOCALE
}

/** Accepts only a locale SahajCloud defines. Anything else reads as {@link DEFAULT_LOCALE}. */
export function parseLocale(raw: string | undefined): Locale {
  return raw && isLocale(raw) ? raw : DEFAULT_LOCALE
}

/** Locales that read right-to-left. Drives `<html dir>`. */
const RTL_LOCALES: ReadonlySet<string> = new Set(['fa'])

/** Text direction for a locale, for `<html dir>`. */
export function localeDirection(locale: Locale): 'ltr' | 'rtl' {
  return RTL_LOCALES.has(locale) ? 'rtl' : 'ltr'
}
