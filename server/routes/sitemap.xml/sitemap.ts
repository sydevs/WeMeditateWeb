/**
 * Pure builders for `/sitemap.xml`.
 *
 * This file has no I/O, so the awkward part (escaping) stays unit-testable
 * without a request. The reads and the Hono wiring live in `route.ts`.
 */

import type { Alternate } from '@/lib/seo/hreflang'

/** One `<url>` entry. */
export interface SitemapUrl {
  /**
   * The absolute URL, percent-encoded by whoever built it — `localeUrl` for a
   * content row, upstream's own `webUrl` for an atlas one. Nothing here
   * respells a URL, so a raw native-letter `<loc>` is a producer's bug.
   */
  loc: string
  /** ISO 8601 timestamp, omitted when the source has none. */
  lastmod?: string | null
  /**
   * The URL's `hreflang` cluster, as `xhtml:link` children.
   *
   * Built by `buildAlternates`, the same function the page `<head>` uses,
   * so the two annotations of one URL cannot disagree. Omitted or empty
   * means the document advertises no translations.
   */
  alternates?: readonly Alternate[]
}

/**
 * Escapes a string for XML text content.
 *
 * A sitemap carries SahajCloud-derived URLs. A slug or query string with an `&`
 * produces a document no parser accepts. That fails silently, as an empty
 * sitemap, instead of loudly. This is the worst kind of failure. The five
 * predefined entities are all XML has.
 */
export function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * A sitemap document: one file, no index and no pagination, because the whole surface is a few
 * thousand URLs against the 50,000 and 50 MB one sitemap allows. Duplicates are collapsed, because
 * the same URL arriving from two sources is a validation warning rather than a harmless repeat.
 *
 * ⚠ The `xhtml` namespace is declared on `<urlset>` unconditionally, not only when an entry
 * carries alternates: an `xhtml:link` child under an undeclared prefix makes the whole document
 * invalid, and Search Console then rejects every URL in it.
 */
export function buildSitemapXml(urls: SitemapUrl[]): string {
  const seen = new Set<string>()
  const entries: string[] = []

  for (const url of urls) {
    const loc = url.loc

    if (!loc || seen.has(loc)) {
      continue
    }
    seen.add(loc)

    const lastmod = url.lastmod ? `<lastmod>${xmlEscape(url.lastmod)}</lastmod>` : ''
    const alternates = (url.alternates ?? [])
      .map(
        (alternate) =>
          `<xhtml:link rel="alternate" hreflang="${xmlEscape(alternate.hreflang)}" href="${xmlEscape(alternate.href)}"/>`,
      )
      .join('')

    entries.push(`<url><loc>${xmlEscape(loc)}</loc>${lastmod}${alternates}</url>`)
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n')
}
