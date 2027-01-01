/**
 * What the atlas endpoints answer, as schemas (SahajCloud #645/#646, stage C3).
 *
 * `types/payload/payload-types.ts` is generated from the collection, global and block schema; a
 * custom root endpoint's answer is not in it. These schemas are the contract instead of a
 * hand-mirrored type, so every consumer's type is inferred from the check the answer actually
 * passes.
 *
 * **Only the fields this site reads are declared**, and unknown keys are stripped, so a field
 * SahajCloud adds changes nothing here. Of each answer, `type`, `title` and a drawable `content`
 * are required; every other field falls back to empty or `null`, so one missing field costs that
 * field and not the page.
 *
 * ⚠ **This module holds Zod, so a component imports only its types, with `import type`.** That
 * import is erased, which is what keeps Zod out of the browser bundle.
 */

import { z } from 'zod'

/** One `<link rel="alternate" hreflang>` row. */
const alternateSchema = z.object({
  hreflang: z.string(),
  href: z.string(),
})

/** One rung of the region ancestry, root first, ending at the page itself. */
const breadcrumbSchema = z.object({
  name: z.string(),
  /** Atlas route, or `null` when a region in the chain has a blank slug. */
  route: z.string().nullable().catch(null),
  /** Canonical URL for that route, or `null` when one cannot be published. */
  url: z.string().nullable().catch(null),
})

export type AtlasSeoBreadcrumb = z.output<typeof breadcrumbSchema>

/** An image, ready for `og:image` or an `<img>`. */
const imageSchema = z.object({
  url: z.string(),
  alt: z.string().nullable().catch(null),
})

/** One class in a region's listing. */
const eventCardSchema = z.object({
  id: z.number(),
  title: z.string(),
  /** Atlas route for this class, e.g. `/gb/london/1204`. */
  route: z.string().nullable().catch(null),
  /** Canonical URL for that route, or `null` when one cannot be published. */
  url: z.string().nullable().catch(null),
  /** One-line schedule. Empty where the class declares none. */
  schedule: z.string().catch(''),
  /** One-line address. Empty for an online class. */
  address: z.string().catch(''),
  online: z.boolean().catch(false),
})

export type AtlasSeoEventCard = z.output<typeof eventCardSchema>

/** The body content of a class page. */
const eventContentSchema = z.object({
  title: z.string(),
  /** ISO 639-1 codes the class is conducted in. */
  languages: z.array(z.string()).catch([]),
  /** `oneLine` is e.g. `Every week on Saturday at 9:26 AM`, empty for a dormant class. */
  schedule: z.object({ oneLine: z.string().catch('') }).catch({ oneLine: '' }),
  /** `null` for an online class. `oneLine` drops the blank parts of the address. */
  address: z
    .object({ oneLine: z.string().catch('') })
    .nullable()
    .catch(null),
  onlineUrl: z.string().nullable().catch(null),
  website: z.string().nullable().catch(null),
  /**
   * The description as plain-text paragraphs, one per block.
   *
   * ⚠ No HTML crosses this wire. Upstream converts Lexical to plain text, so no consumer has to
   * sanitize it. Render these as text. Never render them with `dangerouslySetInnerHTML`.
   */
  paragraphs: z.array(z.string()).catch([]),
  images: z.array(imageSchema).catch([]),
})

export type AtlasSeoEventContent = z.output<typeof eventContentSchema>

/** The body content of a region page. */
const regionContentSchema = z.object({
  name: z.string(),
  subtitle: z.string().nullable().catch(null),
  /**
   * Classes in this region and every region beneath it, so a city's page includes classes held at
   * its shared venues. Capped upstream at 50.
   */
  events: z.array(eventCardSchema).catch([]),
  /** How many such classes exist in total. `events` may be capped below this. */
  eventCount: z.number().catch(0),
})

export type AtlasSeoRegionContent = z.output<typeof regionContentSchema>

/**
 * The body content of the atlas landing page.
 *
 * The root names no region and no event — upstream builds this answer from a global — so there is
 * no name, level or listing. `paragraphs` deliberately matches an event's shape so one code path
 * renders both, and is empty when there is no copy.
 */
const rootContentSchema = z.object({
  paragraphs: z.array(z.string()).catch([]),
})

export type AtlasSeoRootContent = z.output<typeof rootContentSchema>

/** Fields every atlas SEO answer carries, whatever the route resolved to. */
const atlasSeoBase = z.object({
  /** Page title, ready for `<title>`. */
  title: z.string(),
  /** Meta description — plain text, already length-bounded. `null` if none. */
  description: z.string().nullable().catch(null),
  /**
   * The canonical URL, byte-identical to the document's own `webUrl`, or `null` when no owner can
   * publish one. It is the owner's page in the requested language (sydevs/SahajCloud#1386,
   * sydevs/SahajCloud#1391). Never rebuild the ownership walk: a second implementation of it is
   * free to disagree with the first.
   */
  canonical: z.string().nullable().catch(null),
  /** hreflang rows: the enabled atlas locales plus `x-default`. Empty if no canonical. */
  alternates: z.array(alternateSchema).catch([]),
  /**
   * Open Graph properties keyed by their `property` attribute, so a caller can emit them in a loop
   * without knowing any by name. `og:site_name` is deliberately absent upstream — the host page
   * already knows what site it is. Every value is plain text, so React's attribute escaping is all
   * it needs.
   */
  openGraph: z.record(z.string(), z.string()).catch({}),
  /**
   * A complete JSON-LD document, serialized and escaped for `<script type="application/ld+json">`.
   *
   * ⚠ Emit it verbatim: no `JSON.parse`, no `stringify`, no second HTML escape. Upstream's
   * `jsonLdEscape()` already neutralized `</script>` and `<!--`, with escapes that round-trip back
   * to the original characters. Empty publishes no block at all.
   */
  jsonLd: z.string().catch(''),
  /** Region ancestry, root first, ending at this page. */
  breadcrumbs: z.array(breadcrumbSchema).catch([]),
})

/**
 * `GET /api/atlas/seo` success body.
 *
 * A union discriminated on `type`: narrowing once yields the content shape for that variant,
 * instead of an object where half the fields are `null`.
 *
 * ⚠ **The last member is the answer this build cannot draw** — a variant SahajCloud added, or a
 * known one whose required content did not arrive. It keeps every field the `<head>` is built
 * from and answers `content: null`, so such a page is still described rather than losing its
 * metadata to a failed read. It is spelled `unknown` so the renderer's switch stays exhaustive,
 * and a new *known* variant is still a compile error there.
 */
export const atlasSeoSchema = z.union([
  atlasSeoBase.extend({ type: z.literal('root'), content: rootContentSchema }),
  atlasSeoBase.extend({ type: z.literal('region'), content: regionContentSchema }),
  atlasSeoBase.extend({ type: z.literal('event'), content: eventContentSchema }),
  atlasSeoBase
    .extend({ type: z.string() })
    .transform((seo) => ({ ...seo, type: 'unknown' as const, content: null })),
])

export type AtlasSeoResponse = z.output<typeof atlasSeoSchema>

/**
 * One `<url>` row from `GET /api/atlas/sitemap`.
 *
 * Every row is a URL **the calling API key's client owns**. Ownership runs per subtree with the
 * nearest declaring ancestor winning, so the answer has already dropped the regions another
 * national site canonicalizes (#640). A client owning no subtree gets no rows, which is an answer
 * and never a failure.
 */
export const atlasSitemapUrlSchema = z.object({
  /**
   * The canonical URL to publish, byte-identical to the `canonical` that
   * `GET /api/atlas/seo?route=…` returns for the same route. Both are the document's own `webUrl`,
   * read upstream rather than recomposed, so a sitemap entry and that page's
   * `<link rel="canonical">` cannot disagree.
   */
  loc: z.string().min(1),
  /** ISO 8601 instant the document was last edited — `<lastmod>`. */
  lastmod: z.string().nullable().catch(null),
})
