/**
 * `GET /sitemap.xml`.
 *
 * This app shipped with no sitemap, so nothing on it was discoverable except
 * by following links. The `/map` routes (#62) exist to be indexable, so
 * they need a sitemap to be worth adding.
 *
 * Every read here degrades to empty, instead of failing the response. A
 * partial sitemap is still useful.
 */

import type { Hono } from 'hono'
import { ROOT_FILE_CACHE_CONTROL } from '@/server/cache-headers'
import { degrade, warnOnce, withRetry } from '@/server/error-utils'
import {
  createPayloadClient,
  getAtlasSitemapUrls,
  getWebConfig,
  type SahajCloudEnv,
} from '@/server/sahajcloud'
import { buildSitemapXml, type SitemapUrl } from './sitemap'
import { isCanonicalOrigin } from '@/lib/seo/canonical-origin'
import { buildAlternates, advertisedLocales } from '@/lib/seo/hreflang'
import { type Locale } from '@/types/sahajcloud'
import { DEFAULT_LOCALE, servedLocale } from '@/lib/i18n/locales'
import { localeUrl } from '@/lib/urls/urls'
import { documentHref } from '@/lib/urls/document-routes'
import type { PagesSelect, MeditationsSelect, LecturesSelect } from '@/types/payload/payload-types'

/** Documents per content read. Each page of a walk is one subrequest. */
const CONTENT_READ_LIMIT = 500

/**
 * Pages one collection's walk may take. The atlas half takes up to 45,000 of the 50,000 URLs one
 * sitemap file may hold (`SITEMAP_URL_CAP`), so the three collections share the other 5,000.
 * shortcut: a collection past 1,500 documents is listed to here and reported, so split the
 * sitemap into an index before one gets there.
 */
const MAX_CONTENT_PAGES = 3

/**
 * Field selections for the sitemap reads, typed against the generated `*Select` interfaces per
 * `server/AGENTS.md`, so a SahajCloud schema change is a compile error rather than a silent 400 at
 * runtime. `updatedAt` feeds `<lastmod>`, and every doc carries its id regardless.
 */
const PAGE_SITEMAP_SELECT = {
  // `slug` stays beside `path` to find the home document, which
  // `wm-web-config` names by slug.
  slug: true,
  path: true,
  updatedAt: true,
  _status: true,
} satisfies PagesSelect<true>
// `locale` is the language the recording was made in, which decides the address its row carries.
const MEDITATION_SITEMAP_SELECT = {
  locale: true,
  updatedAt: true,
} satisfies MeditationsSelect<true>
const LECTURE_SITEMAP_SELECT = { updatedAt: true } satisfies LecturesSelect<true>

/** `updatedAt` as a `<lastmod>` value, or null when the row has none. */
function lastmodOf(doc: { updatedAt?: string | null }): string | null {
  return typeof doc.updatedAt === 'string' ? doc.updatedAt : null
}

/**
 * What the sitemap needs from the site config: the locales it offers, and which page `/` serves.
 * The one read the annotation adds, and cheap — the rendered sitemap carries an hour of
 * `max-age`, and the config read behind it is edge-cached and shared with every page render. A
 * failure degrades to an English-only cluster and an unannotated `/`, never to a wrong one.
 */
async function getSiteAnnotation(): Promise<{ offered: Locale[]; homeSlug: string | null }> {
  try {
    const settings = await getWebConfig({ locale: DEFAULT_LOCALE })

    return { offered: settings.availableLocales, homeSlug: settings.homePage?.slug ?? null }
  } catch (error) {
    // Logged, not reported: `getWebConfig`'s own retry already reports this.
    console.warn('[getSiteAnnotation] falling back to English-only alternates:', error)

    return { offered: [DEFAULT_LOCALE], homeSlug: null }
  }
}

/** Every document of one collection, a page at a time, up to the ceiling. */
async function readEvery<T>(
  collection: string,
  readPage: (page: number) => Promise<{ docs?: T[]; hasNextPage?: boolean } | undefined>,
): Promise<T[]> {
  const docs: T[] = []

  for (let page = 1; page <= MAX_CONTENT_PAGES; page++) {
    const result = await readPage(page)

    docs.push(...(result?.docs ?? []))

    if (!result?.hasNextPage) return docs
  }

  warnOnce(collection, 'Sitemap content read hit its page ceiling; the sitemap is truncated', {
    source: 'getContentSitemapUrls',
    extra: { collection, listed: docs.length },
  })

  return docs
}

/** Every page, meditation and lecture, with what the sitemap lists of each. */
async function readContentDocs() {
  const client = createPayloadClient()
  // Sorted by id so a document created mid-walk lands on the last page, rather than shifting
  // every later page by one. Each read spells its own `locale`: a shared default that two of the
  // three override is what left the meditation list narrowed to English.
  const read = { limit: CONTENT_READ_LIMIT, depth: 0, sort: 'id' }

  const [pages, meditations, lectures] = await Promise.all([
    // `locale: 'all'` makes `_status` arrive as a per-locale map, and adds
    // no query: `slug` and `updatedAt` are not localized, so they come back
    // as plain values in the same response.
    readEvery('pages', (page) =>
      client.find({
        collection: 'pages',
        ...read,
        page,
        locale: 'all',
        select: PAGE_SITEMAP_SELECT,
      }),
    ),
    // ⚠ `locale: 'all'` is the only spelling that reaches a meditation recorded in another
    // language: SahajCloud narrows every other `find` on the collection to the one requested
    // (server/sahajcloud/AGENTS.md). `locale` and `updatedAt` are unlocalized, so neither comes
    // back as a per-locale map.
    readEvery('meditations', (page) =>
      client.find({
        collection: 'meditations',
        ...read,
        page,
        locale: 'all',
        select: MEDITATION_SITEMAP_SELECT,
      }),
    ),
    readEvery('lectures', (page) =>
      client.find({
        collection: 'lectures',
        ...read,
        page,
        locale: DEFAULT_LOCALE,
        select: LECTURE_SITEMAP_SELECT,
      }),
    ),
  ])

  return { pages, meditations, lectures }
}

/**
 * Site-content URLs (pages, meditations, and lectures), each annotated with its `hreflang`
 * cluster. The path shapes mirror `ROUTE_BUILDERS` in `lib/urls/document-routes.ts`, which owns
 * the inverse direction. **One row per document, carrying an `xhtml:link` per locale**, never one
 * row per locale variant — and a bare URL for a collection with no per-locale publish state.
 */
async function getContentSitemapUrls(origin: string): Promise<SitemapUrl[]> {
  // How a URL of ours is spelled is `lib/urls/urls.ts`'s answer, never a
  // consumer's: a native-letter slug reaches `<loc>` percent-encoded because
  // this is `localeUrl`, and the sitemap builder encodes nothing.
  const url = (path: string) => localeUrl(origin, DEFAULT_LOCALE, path)

  // A sitemap that lists less than everything still helps. One that 500s
  // does not — and the home page is listable without reading anything.
  const degradation = {
    source: 'getContentSitemapUrls',
    message: 'getContentSitemapUrls failed; sitemap lists only the home page',
    key: origin,
    fallback: [{ loc: url('/') }],
    extra: { origin },
  }

  return degrade(async () => {
    const [{ offered, homeSlug }, docs] = await Promise.all([
      getSiteAnnotation(),
      withRetry(readContentDocs, { reportFailure: false }),
    ])

    // `/` serves the config's `homePage`, so it advertises that page's
    // locales. Its `_status` is already in the list read above — there is
    // no second read for the home page.
    const home = homeSlug ? docs.pages.find((doc) => doc.slug === homeSlug) : undefined
    const cluster = (path: string, status: unknown) =>
      buildAlternates({ origin, path, locales: advertisedLocales(status, offered) })

    return [
      {
        loc: url('/'),
        lastmod: home ? lastmodOf(home) : null,
        alternates: cluster('/', home?._status),
      },
      // Every row comes from the builder every internal link uses, so a row and a link cannot
      // spell one page two ways — at the nested path, where it answers 200. A page whose path
      // SahajCloud cannot compose yields no row at all. The home document is listed once, as
      // `/`: listing its own slug, which 302s there, would hand a crawler two URLs for one page.
      ...docs.pages
        .filter((doc) => doc !== home)
        .flatMap((doc) => {
          const path = documentHref('pages', doc)

          return path
            ? [{ loc: url(path), lastmod: lastmodOf(doc), alternates: cluster(path, doc._status) }]
            : []
        }),
      // A meditation is recorded in one language and carries no translation, so its row is
      // spelled in the language its own page answers 200 in, rather than at the bare English
      // address every other row takes.
      ...docs.meditations.map((doc) => ({
        loc: localeUrl(origin, servedLocale(doc.locale, offered), `/meditations/${doc.id}`),
        lastmod: lastmodOf(doc),
      })),
      ...docs.lectures.map((doc) => ({
        loc: url(`/lectures/${doc.id}`),
        lastmod: lastmodOf(doc),
      })),
    ]
  }, degradation)
}

export function registerSitemap(app: Hono<SahajCloudEnv>): void {
  app.get('/sitemap.xml', async (c) => {
    const origin = new URL(c.req.url).origin

    // A preview origin already tells crawlers to stay out. Serving it a
    // full sitemap would only invite the indexing that robots.txt just refused.
    if (!isCanonicalOrigin(origin)) {
      c.header('Content-Type', 'application/xml; charset=utf-8')

      return c.body(buildSitemapXml([]))
    }

    const [content, atlas] = await Promise.all([
      getContentSitemapUrls(origin),
      getAtlasSitemapUrls(origin),
    ])

    c.header('Content-Type', 'application/xml; charset=utf-8')
    c.header('Cache-Control', ROOT_FILE_CACHE_CONTROL)

    return c.body(buildSitemapXml([...content, ...atlas]))
  })
}
