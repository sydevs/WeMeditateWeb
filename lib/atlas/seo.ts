/**
 * The `<head>` an atlas page publishes, from the SEO document the C3 endpoint
 * serves.
 *
 * The server owns the `<head>` and the widget owns the body: the widget never
 * writes to a host's head, so these tags are all a crawler or a scraper sees.
 *
 * ⚠ **Everything comes from the endpoint, the canonical and the hreflang
 * cluster included.** Both are SahajCloud's answer for this page's language —
 * `/fr/map/…` canonicalises to itself, or to the French page of the site that
 * owns the region — never recomputed: the ownership walk that produces them
 * lives upstream, and a second implementation would be free to disagree.
 *
 * This only adapts that answer to the {@link SeoDocument} every other route
 * builds, so one generator renders every head (`lib/seo/head-html.ts`).
 */

import type { AtlasSeoResponse } from '@/types/atlas'
import type { SeoDocument } from '@/lib/seo/head'
import { encodeUrl } from '@/lib/urls/urls'

/** vike-react emits these from the `title` and `description` settings. */
const OG_EMITTED_BY_CONFIG: ReadonlySet<string> = new Set(['og:title', 'og:description'])

/** The atlas answer as the document the generator renders. */
export function atlasSeo(seo: AtlasSeoResponse): SeoDocument {
  return {
    title: seo.title,
    description: seo.description,
    // Upstream's `webUrl` is already percent-encoded. The encoding is
    // idempotent, so this only guarantees a raw Unicode slug (`webPath`'s
    // spelling) never reaches the HTML.
    canonical: seo.canonical ? encodeUrl(seo.canonical) : seo.canonical,
    // SahajCloud's cluster: each language's own page for this route — the owning
    // site's, else We Meditate's `/{locale}/map` (sydevs/SahajAtlasWeb#667). It
    // can name another site's page, so it is never merged with a content page's.
    alternates: seo.alternates.map((alternate) => ({
      ...alternate,
      href: encodeUrl(alternate.href),
    })),
    meta: Object.entries(seo.openGraph)
      .filter(([property]) => !OG_EMITTED_BY_CONFIG.has(property))
      .map(([property, content]) => ({ property, content })),
    // A card promising a large image and carrying none renders as an empty box.
    seoMeta: seo.openGraph['og:image'] ? { twitterCard: 'summary_large_image' } : {},
    jsonLd: seo.jsonLd,
  }
}
