import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Hono } from 'hono'
import { EN_TRANSLATIONS } from '@/lib/i18n/i18n'
import type { SahajCloudEnv } from '@/server/sahajcloud/context'

const find = vi.fn()
const findGlobal = vi.fn()
// The atlas half is one custom-endpoint read, so it goes through `fetch`
// rather than the SDK client the content half uses.
const fetchMock = vi.fn()

vi.stubGlobal('fetch', fetchMock)

vi.mock('@/server/sahajcloud/context', () => ({
  getSahajCloudContext: () => ({ apiKey: 'test-key', baseURL: 'https://sahajcloud.test' }),
}))
const { captureMessage } = vi.hoisted(() => ({ captureMessage: vi.fn() }))

vi.mock('@sentry/cloudflare', () => ({ captureMessage }))
vi.mock('@/server/sahajcloud/payload-client', () => ({
  createPayloadClient: () => ({ find, findGlobal }),
}))
// The stub runs the read once, so no test waits on real backoff.
// `retrySpy` keeps the call visible to the tests that assert one.
// error-utils.test.ts covers what withRetry itself does.
const { retrySpy } = vi.hoisted(() => ({ retrySpy: vi.fn() }))

vi.mock('@/server/error-utils', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/error-utils')>()

  return {
    ...actual,
    withRetry: (fn: () => unknown, config?: unknown) => {
      retrySpy(config)

      return fn()
    },
  }
})

const { registerSitemap } = await import('./route')
const { SITEMAP_URL_CAP } = await import('@/server/sahajcloud/atlas')
const { forgetReportedWarnings } = await import('@/server/error-utils')

function app() {
  const instance = new Hono<SahajCloudEnv>()

  registerSitemap(instance)

  return instance
}

const get = (path: string, origin = 'https://wemeditate.com') => app().request(`${origin}${path}`)

/** Payload's find(), answering per collection. */
function stubCollections(docs: Record<string, unknown[]>) {
  find.mockImplementation(async ({ collection }: { collection: string }) => ({
    docs: docs[collection] ?? [],
    hasNextPage: false,
  }))
}

/** The `wm-web-config` global, which supplies the locale set and `/`'s page. */
function stubConfig(config: Record<string, unknown> = {}) {
  const webConfig = {
    availableLocales: ['en'],
    homePage: null,
    featuredPages: [],
    featuredArticles: [],
    classPages: [],
    knowledgePages: [],
    infoPages: [],
    ...config,
  }

  // The manifest route reads `wm-web-translations` through this same client,
  // and a config object standing in for it renders every name as its own key
  // path. So the stub answers per slug.
  findGlobal.mockImplementation(async ({ slug }: { slug: string }) =>
    slug === 'wm-web-translations' ? EN_TRANSLATIONS : webConfig,
  )
}

/**
 * `GET /api/atlas/sitemap` — the client-scoped read behind the atlas half.
 *
 * Shape mirrored from SahajCloud's `src/endpoints/responseTypes.ts`. Every
 * `loc` is the document's own `webUrl`, so it arrives absolute and already
 * narrowed to the regions this API key's client owns.
 */
function stubAtlas(urls: { loc: string; lastmod?: string }[], status = 200) {
  fetchMock.mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => ({
      generated: '2026-09-21T00:00:00.000Z',
      // Upstream drops any document without an `updatedAt`, so every row it
      // sends carries a `lastmod`. A null here would model a body SahajCloud
      // cannot produce.
      urls: urls.map((url, index) => ({
        lastmod: '2026-01-01T00:00:00.000Z',
        route: `/r${index}`,
        ...url,
      })),
    }),
  })
}

beforeEach(() => {
  retrySpy.mockClear()
  captureMessage.mockClear()
  forgetReportedWarnings()
  find.mockReset()
  findGlobal.mockReset()
  fetchMock.mockReset()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
  stubCollections({})
  stubConfig()
  stubAtlas([])
})

describe('/sitemap.xml', () => {
  it('lists pages at their nested path and documents by id, plus the homepage', async () => {
    stubCollections({
      pages: [
        { id: 1, slug: 'about', path: 'about', updatedAt: '2026-08-01T00:00:00.000Z' },
        { id: 4, slug: 'kundalini', path: 'subtle-system/kundalini' },
      ],
      meditations: [{ id: 142, locale: 'en', updatedAt: '2026-08-02T00:00:00.000Z' }],
      lectures: [{ id: 163, updatedAt: null }],
    })

    const xml = await (await get('/sitemap.xml')).text()

    expect(xml).toContain('<loc>https://wemeditate.com/</loc>')
    expect(xml).toContain('<loc>https://wemeditate.com/about</loc>')
    // The address the page answers 200 at. Its flat spelling 302s there, and a
    // sitemap listing a redirect hands a crawler two URLs for one document.
    expect(xml).toContain('<loc>https://wemeditate.com/subtle-system/kundalini</loc>')
    expect(xml).not.toContain('<loc>https://wemeditate.com/kundalini</loc>')
    expect(xml).toContain('<loc>https://wemeditate.com/meditations/142</loc>')
    expect(xml).toContain('<loc>https://wemeditate.com/lectures/163</loc>')
    expect(xml).toContain('<lastmod>2026-08-01T00:00:00.000Z</lastmod>')
  })

  it('serves it as XML', async () => {
    const response = await get('/sitemap.xml')

    expect(response.headers.get('Content-Type')).toContain('application/xml')
  })

  it('skips a page with no address rather than listing a URL that 404s', async () => {
    // An unpublished page comes back without a slug, so SahajCloud composes no
    // path for it; nor for one whose ancestor chain it could not resolve.
    stubCollections({
      pages: [
        { id: 2, slug: null, path: null },
        { id: 3, slug: 'contact', path: 'contact' },
      ],
    })

    const xml = await (await get('/sitemap.xml')).text()

    expect(xml).toContain('/contact')
    expect(xml).not.toContain('<loc>https://wemeditate.com/null</loc>')
  })

  it('retries every read behind it', async () => {
    await get('/sitemap.xml')

    // The config read, the content documents, and the atlas half. Each
    // degrades quietly (#98), so an unretried blip drops a whole section
    // from a response that still answers 200.
    expect(retrySpy).toHaveBeenCalledTimes(3)
    expect(retrySpy.mock.calls.every(([config]) => config?.maxAttempts === undefined)).toBe(true)
  })

  describe('hreflang alternates', () => {
    it('annotates a page with the locales it is published in', async () => {
      stubConfig({ availableLocales: ['en', 'fr', 'de'] })
      stubCollections({
        pages: [
          { id: 1, slug: 'about', path: 'about', _status: { en: 'published', fr: 'published' } },
        ],
      })

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).toContain('hreflang="en" href="https://wemeditate.com/about"')
      expect(xml).toContain('hreflang="fr" href="https://wemeditate.com/fr/about"')
      expect(xml).toContain('hreflang="x-default" href="https://wemeditate.com/about"')
    })

    it('omits a locale the page is not published in, though the site offers it', async () => {
      // The criterion the ticket's whole investigation was about: using
      // availableLocales here would declare a French translation that does
      // not exist, and Google drops the cluster.
      stubConfig({ availableLocales: ['en', 'fr', 'de'] })
      stubCollections({
        pages: [{ id: 1, slug: 'about', path: 'about', _status: { en: 'published', fr: 'draft' } }],
      })

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).not.toContain('/fr/about')
      expect(xml).not.toContain('/de/about')
    })

    it('reads the whole status map in the page list read, adding no query', async () => {
      stubConfig({ availableLocales: ['en', 'fr'] })
      stubCollections({
        pages: [{ id: 1, slug: 'about', path: 'about', _status: { en: 'published' } }],
      })

      await (await get('/sitemap.xml')).text()

      // One read per content collection. The per-locale map rides along on
      // the pages read, `getSiteAnnotation` is a global read rather than a
      // find, and the atlas half is a single `fetch` to its own endpoint.
      const pageReads = find.mock.calls.filter(([args]) => args.collection === 'pages')

      expect(find).toHaveBeenCalledTimes(3)
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(pageReads).toHaveLength(1)
      expect(pageReads[0][0]).toMatchObject({ locale: 'all' })
      // The one read this annotation adds, shared with every page render.
      expect(findGlobal).toHaveBeenCalledTimes(1)
    })

    it('annotates / with the home page document, not with the route', async () => {
      stubConfig({
        availableLocales: ['en', 'fr'],
        homePage: { id: 9, slug: 'home', title: 'Home' },
      })
      stubCollections({
        pages: [
          { id: 9, slug: 'home', path: 'home', _status: { en: 'published', fr: 'published' } },
        ],
      })

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).toContain(
        '<url><loc>https://wemeditate.com/</loc><xhtml:link rel="alternate" hreflang="en" href="https://wemeditate.com/"/><xhtml:link rel="alternate" hreflang="fr" href="https://wemeditate.com/fr"/>',
      )
    })

    it('lists the home document once, as /, and not again at its own slug', async () => {
      // `pages/[slug]/+route.ts` serves `/home` too. Listing both offers a
      // crawler two self-canonical URLs for one document, each with its own
      // cluster — the duplicate-content shape this annotation avoids.
      stubConfig({
        availableLocales: ['en', 'fr'],
        homePage: { id: 9, slug: 'home', title: 'Home' },
      })
      stubCollections({
        pages: [
          {
            id: 9,
            slug: 'home',
            path: 'home',
            updatedAt: '2026-08-03T00:00:00.000Z',
            _status: { en: 'published', fr: 'published' },
          },
          { id: 1, slug: 'about', path: 'about', _status: { en: 'published' } },
        ],
      })

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).not.toContain('<loc>https://wemeditate.com/home</loc>')
      expect(xml).toContain('<loc>https://wemeditate.com/about</loc>')
      // `/` carries the document's own lastmod, which the read already held.
      expect(xml).toContain(
        '<url><loc>https://wemeditate.com/</loc><lastmod>2026-08-03T00:00:00.000Z</lastmod>',
      )
    })

    it('leaves meditations and lectures unannotated', async () => {
      // Neither collection opts into per-locale publish state upstream, so
      // neither has a per-document translation claim to make.
      stubConfig({ availableLocales: ['en', 'fr'] })
      stubCollections({
        meditations: [{ id: 142, locale: 'en', updatedAt: null }],
        lectures: [{ id: 163, updatedAt: null }],
      })

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).toContain('<url><loc>https://wemeditate.com/meditations/142</loc></url>')
      expect(xml).toContain('<url><loc>https://wemeditate.com/lectures/163</loc></url>')
    })

    it('still lists the home page when the config read fails', async () => {
      findGlobal.mockRejectedValue(new Error('SahajCloud unavailable'))
      stubCollections({
        pages: [{ id: 1, slug: 'about', path: 'about', _status: { en: 'published' } }],
      })

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).toContain('<loc>https://wemeditate.com/</loc>')
      expect(xml).toContain('<loc>https://wemeditate.com/about</loc>')
      // `getWebConfig`'s own retry reports this failure; a second report here
      // would spend two events on one cause.
      expect(captureMessage).not.toHaveBeenCalled()
    })

    it('still lists the home page when the content reads fail', async () => {
      find.mockRejectedValue(new Error('SahajCloud unavailable'))

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).toContain('<url><loc>https://wemeditate.com/</loc></url>')
    })
  })

  describe("a meditation's language", () => {
    // A meditation is recorded in one language rather than translated, so its row must name the
    // address that language answers 200 at. Listing the bare English one for a French recording
    // hands a crawler a 302, and listing `/it/…` for a language the site does not offer hands it
    // a 404 (`server/site-context.ts`).
    it("lists a recording in an offered language at that language's address", async () => {
      stubConfig({ availableLocales: ['en', 'fr'] })
      stubCollections({ meditations: [{ id: 142, locale: 'fr', updatedAt: null }] })

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).toContain('<url><loc>https://wemeditate.com/fr/meditations/142</loc></url>')
      expect(xml).not.toContain('<loc>https://wemeditate.com/meditations/142</loc>')
    })

    it('lists a recording in a language the site does not offer at its English address', async () => {
      stubConfig({ availableLocales: ['en', 'fr'] })
      stubCollections({ meditations: [{ id: 142, locale: 'it', updatedAt: null }] })

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).toContain('<url><loc>https://wemeditate.com/meditations/142</loc></url>')
      expect(xml).not.toContain('/it/meditations/142')
    })

    it('lists an English recording bare, as every other English row is', async () => {
      stubConfig({ availableLocales: ['en', 'fr'] })
      stubCollections({ meditations: [{ id: 142, locale: 'en', updatedAt: null }] })

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).toContain('<url><loc>https://wemeditate.com/meditations/142</loc></url>')
      expect(xml).not.toContain('/en/meditations/142')
    })

    it('reads the collection at locale=all, the one spelling that finds every row', async () => {
      // `filterMeditationsByLocale` narrows every other `find` on the collection to the requested
      // language, so `locale: 'en'` answers with the English recordings alone.
      stubCollections({ meditations: [{ id: 142, locale: 'en', updatedAt: null }] })

      await (await get('/sitemap.xml')).text()

      const reads = find.mock.calls.filter(([args]) => args.collection === 'meditations')

      expect(reads).toHaveLength(1)
      expect(reads[0][0]).toMatchObject({ locale: 'all' })
      expect(reads[0][0].select).toMatchObject({ locale: true })
      // The row's language rides on the list read: no meditation adds a second one.
      expect(find).toHaveBeenCalledTimes(3)
    })

    it('lists a recording in an unoffered language in English when the config read fails', async () => {
      // `getSiteAnnotation` degrades to English-only, so a French recording is listed bare and
      // the live route then 302s it. A partial sitemap beats a 500, and the next read fixes it.
      findGlobal.mockRejectedValue(new Error('SahajCloud unavailable'))
      stubCollections({ meditations: [{ id: 142, locale: 'fr', updatedAt: null }] })

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).toContain('<url><loc>https://wemeditate.com/meditations/142</loc></url>')
      expect(xml).not.toContain('/fr/meditations/142')
    })
  })

  describe('the atlas half', () => {
    it('lists only atlas URLs this origin is the canonical home of', async () => {
      // Ownership is per-subtree, and resolved upstream. The off-origin row
      // is the guard's case: a key whose client canonicalizes elsewhere
      // must not publish that site's URLs here.
      stubAtlas([
        { loc: 'https://wemeditate.com/map/gb/london' },
        { loc: 'https://sahaja.nl/kaart/nl/amsterdam' },
        { loc: 'https://wemeditate.com/map/gb/london/1204' },
      ])

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).toContain('<loc>https://wemeditate.com/map/gb/london</loc>')
      expect(xml).toContain('<loc>https://wemeditate.com/map/gb/london/1204</loc>')
      expect(xml).not.toContain('sahaja.nl')
    })

    it('carries an atlas corpus past the ceiling the collection reads had', async () => {
      // 500 × 4 per collection used to cap this before the origin filter
      // even ran, so atlas growth anywhere truncated the sitemap (#123).
      stubAtlas(
        Array.from({ length: 2_500 }, (_, index) => ({
          loc: `https://wemeditate.com/map/gb/london/${index}`,
        })),
      )

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).toContain('<loc>https://wemeditate.com/map/gb/london/2499</loc>')
    })
  })

  describe('native-letter slugs', () => {
    it('encodes a page slug and its alternates, which a <loc> may not carry raw', async () => {
      stubConfig({ availableLocales: ['en', 'de'] })
      stubCollections({
        pages: [
          {
            id: 1,
            slug: 'über-uns',
            path: 'über-uns',
            _status: { en: 'published', de: 'published' },
          },
        ],
      })

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).toContain('<loc>https://wemeditate.com/%C3%BCber-uns</loc>')
      expect(xml).toContain('href="https://wemeditate.com/de/%C3%BCber-uns"')
      expect(xml).not.toContain('über')
    })

    it('encodes an atlas URL that arrived raw', async () => {
      // `loc` is hand-mirrored from upstream's `webUrl`, which encodes it
      // already. This read is the boundary that holds the spelling, because
      // nothing downstream respells a URL.
      stubAtlas([{ loc: 'https://wemeditate.com/map/bg/софия' }])

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).toContain(
        '<loc>https://wemeditate.com/map/bg/%D1%81%D0%BE%D1%84%D0%B8%D1%8F</loc>',
      )
      expect(xml).not.toContain('софия')
    })
  })

  describe('degradation', () => {
    it('still serves the atlas half when the content reads fail', async () => {
      find.mockRejectedValue(new Error('SahajCloud unavailable'))
      stubAtlas([{ loc: 'https://wemeditate.com/map/gb' }])

      const response = await get('/sitemap.xml')

      expect(response.status).toBe(200)
      await expect(response.text()).resolves.toContain('/map/gb')
    })

    it('still serves the content half when the atlas read is refused', async () => {
      // Exactly what a client without the `sahaj-atlas-client` role gets.
      stubAtlas([], 403)
      stubCollections({ pages: [{ id: 1, slug: 'about', path: 'about', updatedAt: null }] })

      const response = await get('/sitemap.xml')

      expect(response.status).toBe(200)
      await expect(response.text()).resolves.toContain('/about')
    })

    it('serves a well-formed empty sitemap on a preview, matching its robots.txt', async () => {
      const response = await get('/sitemap.xml', 'https://wemeditate-web-pr-62.workers.dev')
      const xml = await response.text()

      expect(response.status).toBe(200)
      expect(xml).toContain('</urlset>')
      expect(xml).not.toContain('<url>')
      // No need to read SahajCloud for a document this response will not fill.
      expect(find).not.toHaveBeenCalled()
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('reports a lost content half to Sentry, once per origin per isolate', async () => {
      find.mockRejectedValue(new Error('SahajCloud unavailable'))

      await get('/sitemap.xml')
      await get('/sitemap.xml')

      expect(captureMessage).toHaveBeenCalledTimes(1)
      expect(captureMessage).toHaveBeenCalledWith(
        'getContentSitemapUrls failed; sitemap lists only the home page',
        expect.objectContaining({ level: 'warning' }),
      )
    })
  })

  describe('the content walk', () => {
    /** A `find` answering `pages[n]` for page n + 1 of one collection, and nothing for the rest. */
    function stubPages(collection: string, pages: { id: number; locale?: string }[][]) {
      find.mockImplementation(async (args: { collection: string; page?: number }) => {
        const index = (args.page ?? 1) - 1

        if (args.collection !== collection) return { docs: [], hasNextPage: false }

        return { docs: pages[index] ?? [], hasNextPage: index < pages.length - 1 }
      })
    }

    it('lists a collection past one read, a page at a time', async () => {
      // A collection larger than one read must still be listed in full.
      stubPages('lectures', [[{ id: 1 }], [{ id: 2 }]])

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).toContain('<loc>https://wemeditate.com/lectures/1</loc>')
      expect(xml).toContain('<loc>https://wemeditate.com/lectures/2</loc>')

      const lectureReads = find.mock.calls.filter(([args]) => args.collection === 'lectures')

      expect(lectureReads.map(([args]) => args.page)).toEqual([1, 2])
      // A document created mid-walk lands on the last page, rather than
      // shifting every later page by one.
      expect(lectureReads[1][0]).toMatchObject({ limit: 500, sort: 'id' })
    })

    it('stops at its ceiling and reports the truncation rather than hiding it', async () => {
      stubPages(
        'meditations',
        Array.from({ length: 5 }, (_, index) => [{ id: index + 1, locale: 'en' }]),
      )

      const xml = await (await get('/sitemap.xml')).text()

      expect(xml).toContain('<loc>https://wemeditate.com/meditations/3</loc>')
      expect(xml).not.toContain('<loc>https://wemeditate.com/meditations/4</loc>')
      expect(captureMessage).toHaveBeenCalledWith(
        expect.stringContaining('truncated'),
        expect.objectContaining({ level: 'warning' }),
      )
    })

    it('keeps the content half inside the room the atlas cap leaves in one file', async () => {
      // A sitemap file holds 50,000 URLs and the atlas half may take
      // SITEMAP_URL_CAP of them. A crawler refuses a file past the limit whole.
      let next = 0

      find.mockImplementation(async () => ({
        docs: Array.from({ length: 500 }, () => {
          const id = ++next

          return { id, slug: `page-${id}`, path: `page-${id}` }
        }),
        hasNextPage: true,
      }))

      const xml = await (await get('/sitemap.xml')).text()
      const listed = xml.match(/<loc>/g)?.length ?? 0

      expect(listed).toBeGreaterThan(1500)
      expect(listed).toBeLessThanOrEqual(50_000 - SITEMAP_URL_CAP)
    })
  })
})
