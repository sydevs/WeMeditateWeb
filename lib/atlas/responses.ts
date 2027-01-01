/**
 * What the atlas endpoints answer, as schemas (SahajCloud #645/#646, stage C3), replacing the
 * response types this repo used to mirror by hand.
 * [docs/rules/zod-validation.md](../../docs/rules/zod-validation.md) owns the boundary these sit
 * on — including why a component may import only the types from here.
 */

import { z } from 'zod'

/**
 * A list that keeps the rows it can read: one row the schema refuses costs that row alone, and a
 * field that is not a list at all falls back to empty.
 *
 * ⚠ The `.catch` spelling every other field here uses is all-or-nothing on an array — one bad row
 * would replace a region's whole listing with "no classes", on a page that has them.
 */
function rowsOf<S extends z.ZodType>(row: S) {
  return z
    .array(row.nullable().catch(null))
    .transform((rows) => rows.filter((kept): kept is z.output<S> => kept !== null))
    .catch([])
}

/** An atlas route and the canonical URL of it — either `null` where none can be published. */
const atlasLink = {
  route: z.string().nullable().catch(null),
  url: z.string().nullable().catch(null),
}

/** One rung of the region ancestry, root first, ending at the page itself. */
const breadcrumbSchema = z.object({ name: z.string(), ...atlasLink })

export type AtlasSeoBreadcrumb = z.output<typeof breadcrumbSchema>

/** One class in a region's listing. */
const eventCardSchema = z.object({
  id: z.number(),
  title: z.string(),
  ...atlasLink,
  /** One-line schedule. Empty where the class declares none. */
  schedule: z.string().catch(''),
  /** One-line address. Empty for an online class. */
  address: z.string().catch(''),
  online: z.boolean().catch(false),
})

export type AtlasSeoEventCard = z.output<typeof eventCardSchema>

/** The body content of a class page. */
const eventContentSchema = z.object({
  title: z.string().catch(''),
  /** ISO 639-1 codes the class is conducted in. */
  languages: rowsOf(z.string()),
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
  paragraphs: rowsOf(z.string()),
  /** Images ready for `og:image` or an `<img>`. */
  images: rowsOf(z.object({ url: z.string(), alt: z.string().nullable().catch(null) })),
})

export type AtlasSeoEventContent = z.output<typeof eventContentSchema>

/** The body content of a region page. */
const regionContentSchema = z.object({
  name: z.string().catch(''),
  subtitle: z.string().nullable().catch(null),
  /**
   * Classes in this region and every region beneath it, so a city's page includes classes held at
   * its shared venues. Capped upstream at 50.
   */
  events: rowsOf(eventCardSchema),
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
  paragraphs: rowsOf(z.string()),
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
  /** `<link rel="alternate" hreflang>` rows: the enabled atlas locales plus `x-default`. */
  alternates: rowsOf(z.object({ hreflang: z.string(), href: z.string() })),
  /**
   * Open Graph properties keyed by their `property` attribute, so a caller can emit them in a loop
   * without knowing any by name. `og:site_name` is deliberately absent upstream — the host page
   * already knows what site it is. A number or a boolean is rendered as its text, so an added
   * numeric property costs nothing; every value reaches an attribute, which React escapes.
   *
   * ⚠ Per value, as `rowsOf` is per row: a single property of some other shape would otherwise
   * drop every tag, `og:image` included.
   */
  openGraph: z
    .record(
      z.string(),
      z.union([z.string(), z.number(), z.boolean()]).transform(String).nullable().catch(null),
    )
    .transform((tags) =>
      Object.fromEntries(
        Object.entries(tags).filter((tag): tag is [string, string] => tag[1] !== null),
      ),
    )
    .catch({}),
  /**
   * A complete JSON-LD document, serialized and escaped for `<script type="application/ld+json">`.
   *
   * ⚠ Emit it verbatim: no `JSON.parse`, no `stringify`, no second HTML escape. Upstream's
   * `jsonLdEscape()` already neutralized `</script>` and `<!--`, with escapes that round-trip back
   * to the original characters. Empty publishes no block at all.
   */
  jsonLd: z.string().catch(''),
  /** Region ancestry, root first, ending at this page. */
  breadcrumbs: rowsOf(breadcrumbSchema),
})

/**
 * `GET /api/atlas/seo` success body, discriminated on `type`: narrowing once yields that
 * variant's content shape, and a body is parsed against its own variant alone.
 */
export const atlasSeoSchema = z
  .discriminatedUnion('type', [
    atlasSeoBase.extend({ type: z.literal('root'), content: rootContentSchema }),
    atlasSeoBase.extend({ type: z.literal('region'), content: regionContentSchema }),
    atlasSeoBase.extend({ type: z.literal('event'), content: eventContentSchema }),
  ])
  .or(
    // ⚠ A variant this build cannot draw keeps every field the `<head>` is built from, so such a
    // page is still described rather than losing its metadata to a failed read. `unknown` keeps
    // the renderer's switch exhaustive. A known `type` arrives here only with no content object
    // at all: every field of one falls back.
    atlasSeoBase
      .extend({ type: z.string() })
      .transform((seo) => ({ ...seo, type: 'unknown' as const, content: null })),
  )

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
