/**
 * Shared helpers for smoke specs that hit the deployed Cloudflare preview.
 *
 * The app has no database. Every page renders server-side from the
 * production PayloadCMS. These helpers verify that the Worker returns
 * real rendered content (not an error boundary) over plain HTTP. That is
 * the right altitude for "did the server load the page?".
 */
import { expect } from 'vitest'
import { JSDOM } from 'jsdom'
import { type Locale } from '@/types/sahajcloud'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
import { ErrorType } from '@/lib/errors/error-type'

/** Resolved base URL of the preview (or fallback) to smoke-test against. */
function getBaseUrl(): string {
  const url = process.env.PREVIEW_URL

  if (!url) {
    throw new Error(
      'PREVIEW_URL is not set. Smoke specs run against a deployed preview — ' +
        'set PREVIEW_URL=https://… (CI sets it from scripts/get-cloudflare-preview-url.mjs).',
    )
  }

  return url.replace(/\/$/, '')
}

export interface PageResult {
  status: number
  finalUrl: string
  /** Absolute: a relative `Location`, which is what this site sends, is resolved against `finalUrl`. */
  location: string | null
  contentType: string
  headers: Headers
  html: string
}

/** Fetch a path on the preview, and return the status, body, and response headers. */
export async function fetchPage(
  path: string,
  init: { redirect?: RequestRedirect; method?: 'GET' | 'HEAD' } = {},
): Promise<PageResult> {
  const res = await fetch(`${getBaseUrl()}${path}`, {
    method: init.method ?? 'GET',
    redirect: init.redirect ?? 'follow',
    signal: AbortSignal.timeout(20_000),
    headers: { 'User-Agent': 'wemeditate-smoke' },
  })
  // A 3xx response (redirect: 'manual') has no useful body. Guard the read.
  const html = res.status >= 300 && res.status < 400 ? '' : await res.text()
  const location = res.headers.get('location')

  return {
    status: res.status,
    finalUrl: res.url,
    location: location && new URL(location, res.url).href,
    contentType: res.headers.get('content-type') ?? '',
    headers: res.headers,
    html,
  }
}

/** The `data-error` attribute ErrorFallback renders for one category. */
function errorMarker(type: ErrorType): string {
  return `data-error="${type}"`
}

/**
 * The markers ErrorFallback renders, one per error category. A real content
 * page must carry none of them.
 *
 * Structural, not copy. Matching the rendered title made the suite depend on
 * wording an editor owns in SahajCloud's admin: a reword there reddened the
 * 404 spec on a healthy preview, and a reword here could leave every marker
 * matching nothing, which passes on a completely broken one.
 * `ErrorFallback.test.tsx` holds the attribute these are built from.
 */
export const ERROR_MARKERS = [
  errorMarker(ErrorType.SERVER),
  errorMarker(ErrorType.CLIENT),
  errorMarker(ErrorType.NETWORK),
  errorMarker(ErrorType.UNKNOWN),
] as const

/** The 404 page's marker, for a suite asserting that page specifically. */
export const NOT_FOUND_MARKER = errorMarker(ErrorType.CLIENT)

/**
 * The document with every <script> block dropped, that is, the markup the
 * reader actually sees.
 *
 * Every page serializes the whole translations object into
 * `<script id="vike_pageContext" type="application/json">`. An assertion over
 * the raw body reads that payload as rendered text — which is how the
 * title-matching ERROR_MARKERS reported "rendered the error page" on every
 * healthy page. Match the rendered markup, so a marker means a rendered page.
 */
export function renderedHtml(html: string): string {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
}

/**
 * Assert the response is a real rendered HTML page: 200, text/html, has a
 * non-empty <title>, and carries no error marker.
 */
export function expectRenders(page: PageResult, path: string): void {
  expect(page.status, `${path} should return 200, got ${page.status}`).toBe(200)
  expect(page.contentType, `${path} should be HTML`).toContain('text/html')

  expect(titleOf(page.html), `${path} should render a non-empty <title>`).toBeTruthy()

  const rendered = renderedHtml(page.html)

  for (const marker of ERROR_MARKERS) {
    expect(rendered.includes(marker), `${path} rendered the error page ("${marker}")`).toBe(false)
  }
}

/**
 * Header and Footer tags that only LayoutChrome emits, that is, only on
 * routes that opt into the site chrome. Embed routes (LayoutRoot only)
 * render neither, so these cleanly separate a chromed page from a bare
 * one.
 */
const CHROME_MARKERS = ['<header', '<footer'] as const

/** Assert the page rendered with the full site chrome (Header and Footer). */
export function expectChrome(page: PageResult, path: string): void {
  for (const marker of CHROME_MARKERS) {
    expect(page.html.includes(marker), `${path} should render site chrome ("${marker}")`).toBe(true)
  }
}

/** Assert the page rendered bare, with no site chrome (for example, an embed route). */
export function expectNoChrome(page: PageResult, path: string): void {
  for (const marker of CHROME_MARKERS) {
    expect(
      page.html.includes(marker),
      `${path} should render bare, without site chrome ("${marker}")`,
    ).toBe(false)
  }
}

/**
 * Assert a content page renders its bare structure: exactly one `<h1>`, a
 * named main menu, and a link to itself in each offered language.
 *
 * The design was removed ahead of a redesign (#404), so the structure is all a
 * content page promises. `count` stands in for the classes nothing asserts any
 * more: a second `<h1>` or a missing menu is how a half-restored design shows.
 */
export function expectBarePage(page: PageResult, path: string): void {
  const rendered = renderedHtml(page.html)
  const count = (pattern: RegExp) => (rendered.match(pattern) ?? []).length

  expect(count(/<h1[\s>]/g), `${path} should render exactly one <h1>`).toBe(1)
  expect(count(/<nav[\s>]/g), `${path} should render a <nav>`).toBeGreaterThanOrEqual(1)
  expect(
    count(/<a\s[^>]*hreflang=/gi),
    `${path} should link to itself in each offered language`,
  ).toBeGreaterThanOrEqual(1)
}

/**
 * Assert the HTML has no broken internal links, that is, links to
 * "/undefined" or "/null". These appear when a page fetches a
 * relationship (for example, a nav item) without resolving its slug.
 * This catches under-populated SahajCloud reads that would otherwise render a
 * 200 page with dead navigation.
 */
export function expectNoBrokenLinks(html: string, path: string): void {
  const broken = [
    ...new Set([...html.matchAll(/href="(\/(?:undefined|null)\b[^"]*)"/gi)].map((m) => m[1])),
  ]

  expect(
    broken,
    `${path} has broken internal links (unresolved slugs): ${broken.join(', ')}`,
  ).toEqual([])
}

/** Same-origin link paths found in the HTML (deduped, anchors/external dropped). */
export function internalLinks(html: string): string[] {
  const found = new Set<string>()

  for (const match of html.matchAll(/href="(\/[^"#]*)"/gi)) {
    const href = match[1]

    if (href.startsWith('//')) continue // protocol-relative = external
    found.add(href.replace(/\/$/, '') || '/')
  }

  return [...found]
}

export interface SahajCloudSamples {
  pageSlug: string | null
  meditationId: string | null
  lectureId: string | null
  /**
   * The locales the site offers, from `wm-web-config.availableLocales`, normalised the way
   * `getWebConfig` normalises it. An empty array is production's value today and does **not** mean
   * the site offers nothing: `getWebConfig` reads it as English only, because `loadSiteContext`
   * 404s every locale outside the set and an empty one would 404 the whole site.
   */
  availableLocales: string[]
}

/**
 * Serialize nested params into PayloadCMS's qs bracket format. For example,
 * { select: { meta: { title: true } } } → "select[meta][title]=true".
 */
function toQueryString(params: Record<string, unknown>, prefix = ''): string {
  return Object.entries(params)
    .flatMap(([key, value]) => {
      const path = prefix ? `${prefix}[${key}]` : key

      return value !== null && typeof value === 'object'
        ? toQueryString(value as Record<string, unknown>, path)
        : `${encodeURIComponent(path)}=${encodeURIComponent(String(value))}`
    })
    .join('&')
}

// SahajCloud enforces select and populate on collection reads, through a
// query-validation hook (PR #23), so a bare query returns 400. This
// mirrors the shapes server/sahajcloud/selects.ts uses.
const PAGE_SELECT = {
  title: true,
  slug: true,
  _status: true,
  meta: { title: true, description: true, image: true },
}
const MEDITATION_SELECT = { title: true, thumbnail: true, _status: true }
// `lectures` carries no `_status`, so a lecture read filters on nothing.
const LECTURE_SELECT = { title: true, type: true, thumbnail: true }
const IMAGE_POPULATE = {
  images: { url: true, filename: true, alt: true, width: true, height: true },
}

/**
 * A locale the site offers other than English, or null. The prefix specs
 * need one, and which one is an editor's choice.
 *
 * ⚠ Not memoised, and neither is `discoverFromSahajCloud`. A failed SahajCloud read
 * degrades to `availableLocales: ['en']`, which is also production's real
 * value, so a cached answer cannot be told from a flake — and caching one
 * would skip every later locale spec in the run on a single timeout.
 */
export async function nonEnglishLocale(): Promise<Locale | null> {
  const offered = (await discoverFromSahajCloud())?.availableLocales ?? []

  return (offered.find((code) => code !== DEFAULT_LOCALE) as Locale | undefined) ?? null
}

/**
 * The page parsed as a browser would, so an assertion reads what the markup claims rather than how
 * a generator happened to spell it. ⚠ A pattern over the raw string read Unhead's graph as no
 * graph at all once its `<script>` carried a `data-hid` attribute, and every assertion over it
 * passed vacuously.
 */
let parsed: { html: string; document: Document } | null = null

function documentOf(html: string): Document {
  if (parsed?.html !== html) {
    parsed = { html, document: new JSDOM(html).window.document }
  }

  return parsed.document
}

/** The page's `<title>` text, trimmed, or the empty string. */
export function titleOf(html: string): string {
  return documentOf(html).title.trim()
}

/** Every `content` value for one meta key, on `property` or `name`, in document order. */
export function metaContent(html: string, key: string): string[] {
  return [...documentOf(html).querySelectorAll('meta')]
    .filter((meta) => meta.getAttribute('property') === key || meta.getAttribute('name') === key)
    .map((meta) => meta.getAttribute('content') ?? '')
}

/**
 * Every `<loc>` a sitemap document lists, in document order.
 *
 * Parsed, not matched: `buildSitemapXml` escapes a `&` in a slug, so a pattern over the raw string
 * reads `&amp;` as part of the URL. The HTML parser handles the namespaced `xhtml:link` children
 * fine — only the `<loc>` text is read.
 */
export function sitemapLocs(xml: string): string[] {
  return [...documentOf(xml).querySelectorAll('loc')].map((loc) => loc.textContent ?? '')
}

/** Every `<link rel="…">` on the page, as its attributes, in document order. */
export function linkAttrs(html: string, rel: string): Record<string, string>[] {
  return [...documentOf(html).querySelectorAll(`link[rel="${rel}"]`)].map((link) =>
    Object.fromEntries([...link.attributes].map((attr) => [attr.name, attr.value])),
  )
}

/** One node of a page's `@graph`, read structurally rather than by schema. */
export type JsonLdNode = Record<string, unknown> & { '@type': string }

/** Every JSON-LD block on the page, parsed. Throws on one that does not parse. */
function jsonLdBlocks(html: string): { '@graph'?: JsonLdNode[] }[] {
  return [...documentOf(html).querySelectorAll('script[type="application/ld+json"]')].map(
    (script) => JSON.parse(script.textContent ?? ''),
  )
}

/** Every node the page's JSON-LD names, across all its blocks. */
export function jsonLdGraph(html: string): JsonLdNode[] {
  return jsonLdBlocks(html).flatMap((graph) => graph['@graph'] ?? [])
}

/** Every `@type` the page's JSON-LD names, across all its blocks. */
export function jsonLdTypes(html: string): string[] {
  return jsonLdGraph(html).map((node) => node['@type'])
}

/** The opening `<html>` tag, which carries `lang` and `dir`. */
export function htmlTag(html: string): string {
  return html.match(/<html[^>]*>/i)?.[0] ?? ''
}

/**
 * Optionally pull deterministic sample content from the production SahajCloud,
 * so ID-specific specs (meditations, lectures) always have a target.
 * Requires the SAHAJCLOUD_API_KEY secret. Returns null when the secret is
 * absent, so callers can call test.skip.
 */
export async function discoverFromSahajCloud(): Promise<SahajCloudSamples | null> {
  const apiKey = process.env.SAHAJCLOUD_API_KEY

  if (!apiKey) return null

  const base = (process.env.PUBLIC__SAHAJCLOUD_URL ?? 'https://cloud.sydevelopers.com').replace(
    /\/$/,
    '',
  )
  const headers = { Authorization: `clients API-Key ${apiKey}` }

  /** A single JSON document, or null with the reason logged. */
  const getJson = async (path: string): Promise<Record<string, unknown> | null> => {
    try {
      const res = await fetch(`${base}/api/${path}`, {
        headers,
        signal: AbortSignal.timeout(15_000),
      })

      if (!res.ok) {
        console.warn(`[discoverFromSahajCloud] GET /api/${path.split('?')[0]} → HTTP ${res.status}`)

        return null
      }

      return (await res.json()) as Record<string, unknown>
    } catch (err) {
      const message = (err as Error).message

      console.warn(`[discoverFromSahajCloud] GET /api/${path.split('?')[0]} → ${message}`)

      return null
    }
  }

  const firstDoc = async (path: string): Promise<Record<string, unknown> | null> => {
    const collection = path.split('?')[0]

    try {
      const res = await fetch(`${base}/api/${path}`, {
        headers,
        signal: AbortSignal.timeout(15_000),
      })

      // Log why discovery found nothing, so a silent skip is diagnosable
      // in CI (for example, 403 means an unauthorized key, and 0 docs
      // means no published content).
      if (!res.ok) {
        console.warn(`[discoverFromSahajCloud] GET /api/${collection} → HTTP ${res.status}`)

        return null
      }
      const body = (await res.json()) as { docs?: Record<string, unknown>[] }
      const doc = body.docs?.[0] ?? null

      if (!doc) console.warn(`[discoverFromSahajCloud] GET /api/${collection} → 0 docs`)

      return doc
    } catch (err) {
      console.warn(`[discoverFromSahajCloud] GET /api/${collection} → ${(err as Error).message}`)

      return null
    }
  }

  const pageQuery = toQueryString({
    limit: 1,
    depth: 2,
    where: { _status: { equals: 'published' } },
    select: PAGE_SELECT,
    populate: IMAGE_POPULATE,
  })
  const meditationQuery = toQueryString({
    limit: 1,
    depth: 2,
    where: { _status: { equals: 'published' } },
    select: MEDITATION_SELECT,
    populate: IMAGE_POPULATE,
  })
  const lectureQuery = toQueryString({
    limit: 1,
    depth: 2,
    select: LECTURE_SELECT,
    populate: IMAGE_POPULATE,
  })
  const page = await firstDoc(`pages?${pageQuery}`)
  const meditation = await firstDoc(`meditations?${meditationQuery}`)
  const lecture = await firstDoc(`lectures?${lectureQuery}`)
  const config = await getJson('globals/wm-web-config?depth=0&select[availableLocales]=true')
  const locales = config?.availableLocales
  const offered = Array.isArray(locales) ? locales.filter((l) => typeof l === 'string') : []

  return {
    pageSlug: typeof page?.slug === 'string' ? page.slug : null,
    meditationId: meditation?.id != null ? String(meditation.id) : null,
    lectureId: lecture?.id != null ? String(lecture.id) : null,
    // Same normalisation as `getWebConfig`, which always offers English: this
    // is the locale set the Worker serves.
    availableLocales: offered.includes(DEFAULT_LOCALE) ? offered : [DEFAULT_LOCALE, ...offered],
  }
}
