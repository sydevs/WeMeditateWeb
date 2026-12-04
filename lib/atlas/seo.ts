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
 * language is a path prefix here and `?locale=` upstream, so no one but this
 * host can spell the URL a language of ours is served at.
 *
 * This only adapts that answer to the {@link SeoDocument} every other route
 * builds, so one generator renders every head (`lib/seo/head-html.ts`).
 */

import type { AtlasSeoResponse } from '@/types/atlas'
import type { Locale } from '@/types/sahajcloud'
import type { SeoDocument } from '@/lib/seo/head'
import { buildAlternates } from '@/lib/seo/hreflang'
import { encodeUrl, localeUrl, sitePathFromUrl } from '@/lib/urls/urls'

/** vike-react emits these from the `title` and `description` settings. */
const OG_EMITTED_BY_CONFIG: ReadonlySet<string> = new Set(['og:title', 'og:description'])

/** Where an atlas URL is published, and the language it is published in. */
export interface AtlasRoute {
  /** The request origin, or null outside a Vike app. */
  origin: string | null
  locale: Locale
  /**
   * The locales the cluster advertises: the site's own set. No atlas document
   * is translated, so each one is served at every locale this site offers.
   */
  locales: readonly Locale[]
}

/** The atlas answer as the document the generator renders. */
export function atlasSeo(seo: AtlasSeoResponse, route: AtlasRoute): SeoDocument {
  const { origin, locale } = route
  // Upstream's `webUrl` is already percent-encoded. The encoding is
  // idempotent, so this only guarantees a raw Unicode slug (`webPath`'s
  // spelling) never reaches the HTML.
  const upstream = seo.canonical ? encodeUrl(seo.canonical) : null
  const path = upstream ? sitePathFromUrl(upstream, origin) : null
  // Null for a region another client owns. Its canonical goes out untouched
  // and alone: a page canonicalising off this origin is in no cluster of ours.
  const ours = path && origin ? { origin, path } : null
  const canonical = ours ? localeUrl(ours.origin, locale, ours.path) : upstream

  return {
    title: seo.title,
    description: seo.description,
    canonical,
    alternates: ours ? buildAlternates({ ...ours, locales: route.locales }) : [],
    meta: Object.entries(seo.openGraph)
      .filter(([property]) => !OG_EMITTED_BY_CONFIG.has(property))
      .map(([property, content]) => ({
        property,
        // Upstream writes its own canonical here, which this site has just
        // respelled. The two naming different URLs is what splits the page.
        content: property === 'og:url' && canonical ? canonical : content,
      })),
    // A card promising a large image and carrying none renders as an empty box.
    seoMeta: seo.openGraph['og:image'] ? { twitterCard: 'summary_large_image' } : {},
    jsonLd: seo.jsonLd,
  }
}
