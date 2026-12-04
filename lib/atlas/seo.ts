/**
 * The `<head>` an atlas page publishes, from the SEO document the C3 endpoint
 * serves.
 *
 * The server owns the `<head>` and the widget owns the body: the widget never
 * writes to a host's head, so these tags are all a crawler or a scraper sees.
 *
 * ⚠ **The canonical's path comes from the endpoint, never recomputed.** The
 * ownership walk that produces it lives upstream, and a second implementation
 * would be free to disagree. Only the locale prefix is this site's own: a
 * language is a path prefix here and `?locale=` upstream.
 *
 * This only adapts that answer to the {@link SeoDocument} every other route
 * builds, so one generator renders every head (`lib/seo/head-html.ts`).
 */

import type { AtlasSeoResponse } from '@/types/atlas'
import type { Locale } from '@/types/sahajcloud'
import type { SeoDocument } from '@/lib/seo/head'
import { buildAlternates } from '@/lib/seo/hreflang'
import { encodeUrl, isSafeHttpUrl, localeUrl, sitePathFromUrl } from '@/lib/urls/urls'

/**
 * Open Graph this document publishes from somewhere other than upstream's row:
 * `og:title` and `og:description` from the two vike-react settings, `og:url`
 * from the canonical below, which upstream spells without our locale prefix.
 */
const OG_EMITTED_ELSEWHERE: ReadonlySet<string> = new Set(['og:title', 'og:description', 'og:url'])

/** Where an atlas URL is published, and the language it is published in. */
export interface AtlasSeoRoute {
  /** Null outside a Vike app, where a guessed origin would be worse than none. */
  origin: string | null
  locale: Locale
  /**
   * The locales the cluster advertises: the site's own set. No atlas document
   * is translated, so each one is served at every locale this site offers.
   */
  locales: readonly Locale[]
}

/** The atlas answer as the document the generator renders. */
export function atlasSeo(seo: AtlasSeoResponse, route: AtlasSeoRoute): SeoDocument {
  const { origin, locale, locales } = route
  // Gated, not repaired: this is an upstream-configured absolute URL reaching
  // a `<link rel="canonical">`, and `sitePathFromUrl` refuses a foreign scheme
  // by answering `null`, which is the pass-through branch below.
  //
  // `encodeUrl` is idempotent, so it only guarantees a raw Unicode slug
  // (`webPath`'s spelling) never reaches the HTML where `webUrl` arrives raw.
  const upstream = seo.canonical && isSafeHttpUrl(seo.canonical) ? encodeUrl(seo.canonical) : null
  const path = upstream ? sitePathFromUrl(upstream, origin) : null
  // No path means a region another client owns, whose canonical goes out
  // untouched and alone: a page canonicalising off this origin is in no
  // cluster of ours.
  const canonical = origin && path ? localeUrl(origin, locale, path) : upstream

  return {
    title: seo.title,
    description: seo.description,
    canonical,
    alternates: origin && path ? buildAlternates({ origin, path, locales }) : [],
    meta: Object.entries(seo.openGraph)
      .filter(([property]) => !OG_EMITTED_ELSEWHERE.has(property))
      .map(([property, content]) => ({ property, content })),
    seoMeta: {
      ogUrl: canonical ?? undefined,
      // A card promising a large image and carrying none renders as an empty box.
      ...(seo.openGraph['og:image'] ? { twitterCard: 'summary_large_image' as const } : {}),
    },
    // shortcut: the graph's own `url` stays locale-free, because upstream
    // serializes it and the host contract is to emit that string verbatim.
    // Lift it when upstream takes the host's locale prefix (sydevs/SahajCloud#1343).
    jsonLd: seo.jsonLd,
  }
}
