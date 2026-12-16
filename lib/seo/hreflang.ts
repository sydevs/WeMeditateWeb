/**
 * The one derivation of a content URL's `hreflang` cluster. Both the page `<head>`
 * (`lib/seo/content-seo.ts`) and `/sitemap.xml` (`server/routes/sitemap.xml/route.ts`) annotate
 * the same URLs, so they must agree on which locales a document advertises: a cluster whose
 * members contradict each other is one Google discards.
 *
 * Nothing here does I/O — the caller brings the `_status` map and the site's locale set — and how
 * a URL is spelled is `lib/urls/urls.ts`'s business, because the language dropdown and the
 * canonical need the same rule.
 */

import type { Locale } from '@/types/sahajcloud'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
import { localeUrl, normalizeContentPath } from '@/lib/urls/urls'

/** One `rel="alternate"` row: a language code and the URL it points at. */
export interface Alternate {
  hreflang: string
  href: string
}

/**
 * The row that names the URL a crawler should use when no advertised
 * locale matches the reader.
 */
export const X_DEFAULT = 'x-default'

/**
 * The locales one document may advertise: published in SahajCloud **and** offered by the site.
 * Both halves are load-bearing. **Published**, because Payload's locale fallback returns English
 * text for an untranslated page, so advertising one declares a translation that does not exist and
 * Google drops the cluster. **Offered**, because `server/site-context.ts` 404s a locale outside
 * `availableLocales`, which leaves no URL to point at.
 *
 * A collection that does not opt into per-locale status has no per-document translation claim to
 * make, so the answer is an empty list and the caller emits a canonical with no cluster.
 */
export function advertisedLocales(status: unknown, offered: readonly Locale[]): Locale[] {
  if (!status || typeof status !== 'object' || Array.isArray(status)) {
    return []
  }

  const map = status as Record<string, unknown>

  // Iterating `offered`, rather than the map's own keys, keeps the emitted
  // rows in a stable, editor-controlled order.
  return offered.filter((locale) => map[locale] === 'published')
}

/**
 * The cluster for one URL: a row per advertised locale, plus `x-default`. Every member carries the
 * same cluster, so the annotation is reciprocal without any member knowing which one it is.
 *
 * `x-default` is the bare English URL, emitted **only** where English is advertised: otherwise the
 * bare URL 404s, and pointing the fallback at a 404 is worse than no fallback. An empty locale
 * list yields no rows at all, which is the truth for a collection with no per-locale state.
 */
export function buildAlternates(options: {
  origin: string
  path: string
  locales: readonly Locale[]
}): Alternate[] {
  const { origin, locales } = options

  if (locales.length === 0) {
    return []
  }

  const path = normalizeContentPath(options.path)
  const alternates: Alternate[] = locales.map((locale) => ({
    hreflang: locale,
    href: localeUrl(origin, locale, path),
  }))

  if (locales.includes(DEFAULT_LOCALE)) {
    alternates.push({ hreflang: X_DEFAULT, href: localeUrl(origin, DEFAULT_LOCALE, path) })
  }

  return alternates
}
