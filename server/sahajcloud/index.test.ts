import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  getDocumentById,
  getLecture,
  getMeditationSongs,
  getPageBySlug,
  getPageLocaleStatus,
  getWebConfig,
  getWebTranslations,
  partitionPublishedPages,
  getRelatedMeditations,
  getRelatedLectures,
} from '.'
import { createPayloadClient } from './payload-client'
import * as Sentry from '@sentry/cloudflare'
import { forgetReportedWarnings } from '@/server/error-utils'
import { detectErrorType, ErrorType } from '@/lib/errors/error-type'
import type { Locale, Page, PageStatus } from '@/types/sahajcloud'

// Stub the SDK factory to capture the query.
vi.mock('./payload-client', () => ({
  createPayloadClient: vi.fn(),
}))
// The shaped nested-route fetchers (related-*) read apiKey and baseURL from context.
vi.mock('./context', () => ({
  getSahajCloudContext: () => ({ apiKey: 'test-key', baseURL: 'https://sahajcloud.test' }),
}))
// Silence the Sentry warnings, and keep their calls countable: each is
// rate-limited per isolate.
const { captureMessage } = vi.hoisted(() => ({ captureMessage: vi.fn() }))

vi.mock('@sentry/cloudflare', () => ({ captureMessage }))
// The stub runs the read once, so no test waits on real backoff. `retrySpy` keeps the config
// visible to the tests that assert one, and `retried.error` the error the ladder was handed,
// which decides whether a real withRetry would try again. error-utils.test.ts covers withRetry.
const { retrySpy, retried } = vi.hoisted(() => ({
  retrySpy: vi.fn(),
  retried: { error: undefined as unknown },
}))

vi.mock('@/server/error-utils', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/error-utils')>()

  return {
    ...actual,
    withRetry: async (fn: () => unknown, config?: unknown) => {
      retrySpy(config)

      try {
        return await fn()
      } catch (error) {
        retried.error = error
        throw error
      }
    },
  }
})

/** Builds a fetch Response stub for the given status and JSON body. */
function fetchResponse(status: number, body: unknown) {
  const response = {
    ok: status >= 200 && status < 300,
    status,
    statusText: '',
    json: async () => body,
  }

  // sahajCloudFetch clones a non-OK response to dump the SahajCloud error body.
  return { ...response, clone: () => response }
}

/** Silences the request log and error dump, and forgets the previous read's error. */
function resetReadState() {
  retried.error = undefined
  forgetReportedWarnings()
  vi.restoreAllMocks()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
}

const page = (id: number, slug: string): Page => ({ id, slug, title: 'T' }) as unknown as Page

describe('partitionPublishedPages', () => {
  it('keeps published pages with a slug; flags bare IDs (unpublished) and slugless objects', () => {
    const { published, unresolved } = partitionPublishedPages([
      page(10, 'meditate-now'),
      7, // unpublished page: SahajCloud returns a bare id instead of a populated object
      page(99, ''), // populated but no slug: cannot form a link
    ])

    expect(published.map((p) => p.slug)).toEqual(['meditate-now'])
    expect(unresolved).toEqual(['id:7', 'id:99(no-slug)'])
  })

  it('treats null/undefined as empty', () => {
    expect(partitionPublishedPages(null)).toEqual({ published: [], unresolved: [] })
    expect(partitionPublishedPages(undefined)).toEqual({ published: [], unresolved: [] })
  })

  it('keeps every page when all are published', () => {
    const { published, unresolved } = partitionPublishedPages([page(1, 'a'), page(2, 'b')])

    expect(published).toHaveLength(2)
    expect(unresolved).toEqual([])
  })
})

describe('getWebConfig featuredArticles', () => {
  it('selects featuredArticles and drops unpublished (bare-id) refs', async () => {
    const findGlobal = vi.fn().mockResolvedValue({
      id: 1,
      homePage: page(1, 'home'),
      featuredPages: [page(2, 'about')],
      // One published article, and one unpublished page (returned as a bare id).
      featuredArticles: [page(3, 'history-of-meditation'), 42],
      classPages: [],
      knowledgePages: [page(4, 'kundalini')],
      infoPages: [],
    })

    vi.mocked(createPayloadClient).mockReturnValue({ findGlobal } as never)

    const config = await getWebConfig({ locale: 'en' })
    const args = findGlobal.mock.calls[0][0]

    // The read must request featuredArticles (per server/AGENTS.md).
    expect(args.select.featuredArticles).toBe(true)
    // The bare-id (unpublished) ref is dropped. Only linkable articles remain.
    expect(config.featuredArticles.map((p) => p.slug)).toEqual(['history-of-meditation'])
  })

  it('populates a config page with exactly the fields `NavPage` promises', async () => {
    const findGlobal = vi.fn().mockResolvedValue({ id: 1 })

    vi.mocked(createPayloadClient).mockReturnValue({ findGlobal } as never)

    await getWebConfig({ locale: 'en' })

    // The config is serialised into every page's HTML, so a key added here is
    // paid for on every render. `NavPage` is what the consumers may read, and
    // this is the read that makes it true.
    const { pages } = findGlobal.mock.calls[0][0].populate

    expect(Object.keys(pages).sort()).toEqual(['meta', 'path', 'slug', 'title'])
    expect(Object.keys(pages.meta).sort()).toEqual(['description', 'image', 'title'])
  })
})

describe('getWebConfig unresolved-reference reporting', () => {
  /** A config whose `featuredArticles` holds one unpublished (bare-id) page. */
  function configWithGap(badId: number) {
    const findGlobal = vi.fn().mockResolvedValue({ id: 1, featuredArticles: [badId] })

    vi.mocked(createPayloadClient).mockReturnValue({ findGlobal } as never)
  }

  it('sends one event per distinct gap, not one per render', async () => {
    resetReadState()
    vi.mocked(Sentry.captureMessage).mockClear()
    configWithGap(9001)

    await getWebConfig({ locale: 'en' })
    await getWebConfig({ locale: 'en' })
    await getWebConfig({ locale: 'fr' })

    // The read runs per render, and the gap stands until an editor publishes
    // the page. Per-render events would spend the Sentry quota on one data gap.
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)
  })

  it('still warns on every render, so the request log keeps the full record', async () => {
    resetReadState()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    configWithGap(9002)

    await getWebConfig({ locale: 'en' })
    await getWebConfig({ locale: 'en' })

    expect(warn).toHaveBeenCalledTimes(2)
  })

  it('reports a gap it has not seen before', async () => {
    resetReadState()
    vi.mocked(Sentry.captureMessage).mockClear()

    configWithGap(9003)
    await getWebConfig({ locale: 'en' })

    configWithGap(9004)
    await getWebConfig({ locale: 'en' })

    expect(Sentry.captureMessage).toHaveBeenCalledTimes(2)
  })
})

describe('getWebConfig availableLocales', () => {
  it.each([
    ['keeps a list that has English in the editor’s own order', ['fr', 'en'], ['fr', 'en']],
    ['adds English to a list without it, so a redirect to English lands', ['fr'], ['en', 'fr']],
    ['offers English alone where nothing is configured', null, ['en']],
    ['drops a code this site has no locale for', ['en', 'zz'], ['en']],
  ])('%s', async (_what, availableLocales, offered) => {
    const findGlobal = vi.fn().mockResolvedValue({ id: 1, availableLocales })

    vi.mocked(createPayloadClient).mockReturnValue({ findGlobal } as never)

    expect((await getWebConfig({ locale: 'en' })).availableLocales).toEqual(offered)
  })
})

describe('getWebConfig homePage', () => {
  it('is null when the home page is unpublished, so `/` 404s instead of rendering blank', async () => {
    const findGlobal = vi.fn().mockResolvedValue({ id: 1, homePage: 7 })

    vi.mocked(createPayloadClient).mockReturnValue({ findGlobal } as never)

    expect((await getWebConfig({ locale: 'en' })).homePage).toBeNull()
  })
})

describe('getDocumentById', () => {
  beforeEach(resetReadState)

  it('returns null for an unknown id, so a stale link 404s instead of 500ing', async () => {
    const notFound = Object.assign(new Error('The requested resource was not found.'), {
      status: 404,
    })
    const findByID = vi.fn().mockRejectedValue(notFound)

    vi.mocked(createPayloadClient).mockReturnValue({ findByID } as never)

    await expect(
      getDocumentById({ collection: 'meditations', id: '999999', locale: 'en' }),
    ).resolves.toBeNull()
  })

  it('still propagates a 500, so a broken backend is not read as a missing document', async () => {
    const serverError = Object.assign(new Error('Internal Server Error'), { status: 500 })
    const findByID = vi.fn().mockRejectedValue(serverError)

    vi.mocked(createPayloadClient).mockReturnValue({ findByID } as never)

    await expect(
      getDocumentById({ collection: 'meditations', id: '12', locale: 'en' }),
    ).rejects.toBe(serverError)
  })
})

describe('getPageBySlug query shape', () => {
  it('reads at depth 3 with narrow per-collection populate for embedded relations', async () => {
    const find = vi.fn().mockResolvedValue({
      docs: [{ id: 1, slug: 'chakras-channels', _status: 'published' }],
    })

    vi.mocked(createPayloadClient).mockReturnValue({ find } as never)

    await getPageBySlug({ slug: 'chakras-channels', locale: 'en' })

    const args = find.mock.calls[0][0]

    expect(args.collection).toBe('pages')
    expect(args.depth).toBe(3)
    // Embedded content relationships are populated narrowly.
    expect(Object.keys(args.populate)).toEqual(
      expect.arrayContaining(['pages', 'meditations', 'lectures', 'albums', 'app-cards', 'images']),
    )
    // The embedded page select also omits the heavy `content` field.
    expect(args.populate.pages.slug).toBe(true)
    expect(args.populate.pages.content).toBeUndefined()
  })

  it('selects an image’s credit for the page’s figures, and only on the page read', async () => {
    const find = vi.fn().mockResolvedValue({ docs: [{ id: 1, slug: 'x', _status: 'published' }] })
    const findGlobal = vi.fn().mockResolvedValue({ id: 1 })

    vi.mocked(createPayloadClient).mockReturnValue({ find, findGlobal } as never)

    await getPageBySlug({ slug: 'x', locale: 'en' })
    await getWebConfig({ locale: 'en' })

    expect(find.mock.calls[0][0].populate.images).toMatchObject({ url: true, credit: true })
    // The config is serialised into every page's HTML, and renders no credit.
    expect(findGlobal.mock.calls[0][0].populate.images.credit).toBeUndefined()
  })

  it('reports an image the page body drops, on a public read only', async () => {
    resetReadState()
    vi.mocked(Sentry.captureMessage).mockClear()
    const content = {
      root: { children: [{ type: 'upload', relationTo: 'images', value: 9201 }] },
    }
    const find = vi.fn().mockResolvedValue({
      docs: [{ id: 1, slug: 'sushumna', _status: 'published', content }],
    })

    vi.mocked(createPayloadClient).mockReturnValue({ find } as never)

    await getPageBySlug({ slug: 'sushumna', locale: 'en', preview: true, previewToken: 't' })
    expect(Sentry.captureMessage).not.toHaveBeenCalled()

    await getPageBySlug({ slug: 'sushumna', locale: 'en' })
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)
  })
})

describe('getPageLocaleStatus', () => {
  it('asks for the per-locale status map in one locale-agnostic read', async () => {
    const status = { en: 'published', fr: 'published', de: 'draft' }
    const find = vi.fn().mockResolvedValue({ docs: [{ id: 1, _status: status }] })

    vi.mocked(createPayloadClient).mockReturnValue({ find } as never)

    const result = await getPageLocaleStatus({ slug: 'about' })
    const args = find.mock.calls[0][0]

    // One read, not one per locale: `all` returns every locale's status in
    // a single query, and nothing but `_status` comes back.
    expect(find).toHaveBeenCalledTimes(1)
    expect(args).toMatchObject({ collection: 'pages', locale: 'all', depth: 0, limit: 1 })
    expect(args.select).toEqual({ _status: true })
    expect(result).toEqual(status)

    // The signature, not only the value. A `Promise<unknown>` here pushed
    // the shape check downstream, into a caller that already had to guard
    // a generated document type for a different reason. `tsc` fails this
    // line if the return type loosens again.
    const typed: Partial<Record<Locale, PageStatus>> = result

    expect(typed.en).toBe('published')
  })

  it('degrades to an empty map rather than failing the page', async () => {
    const find = vi.fn().mockRejectedValue(new Error('SahajCloud unavailable'))

    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.mocked(createPayloadClient).mockReturnValue({ find } as never)

    await expect(getPageLocaleStatus({ slug: 'about' })).resolves.toEqual({})
  })

  it('reports a standing failure once per isolate, and logs every occurrence', async () => {
    resetReadState()
    vi.mocked(Sentry.captureMessage).mockClear()

    const find = vi.fn().mockRejectedValue(new Error('SahajCloud unavailable'))

    vi.mocked(createPayloadClient).mockReturnValue({ find } as never)

    await getPageLocaleStatus({ slug: 'about' })
    await getPageLocaleStatus({ slug: 'contact' })

    // Every page render asks for its cluster, and no key is passed, so one
    // standing failure is one event for the source rather than one per view.
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)
    expect(console.warn).toHaveBeenCalledTimes(2)

    const [message, options] = vi.mocked(Sentry.captureMessage).mock.calls[0]

    expect(message).toContain('hreflang cluster')
    expect(options).toMatchObject({ level: 'warning', extra: { slug: 'about' } })
  })

  it('returns an empty map, never null, for a missing page', async () => {
    // `advertisedLocales` walks the map either way, so the caller never has
    // to distinguish "no page" from "no per-locale status".
    const find = vi.fn().mockResolvedValue({ docs: [] })

    vi.mocked(createPayloadClient).mockReturnValue({ find } as never)

    await expect(getPageLocaleStatus({ slug: 'gone' })).resolves.toEqual({})
  })

  it('tries once, instead of retrying for seconds to decorate the head', async () => {
    // The default is 3 attempts with 1s and 2s backoff. The page content is
    // already in hand when this read fails, so retrying would stall TTFB
    // for an annotation the page renders fine without.
    const find = vi.fn().mockResolvedValue({ docs: [] })

    retrySpy.mockClear()
    vi.mocked(createPayloadClient).mockReturnValue({ find } as never)

    await getPageLocaleStatus({ slug: 'about' })

    expect(retrySpy.mock.calls[0][0]).toMatchObject({ maxAttempts: 1, reportFailure: false })
  })
})

describe('retry policy', () => {
  beforeEach(() => {
    retrySpy.mockClear()
    vi.mocked(createPayloadClient).mockReturnValue({
      find: vi.fn().mockResolvedValue({ docs: [{ id: 1, slug: 'about', _status: 'published' }] }),
    } as never)
  })

  it('retries a public read, so a transient SahajCloud fault never reaches a visitor', async () => {
    // The KV layer this read used to sit behind supplied the retry (#98).
    // Dropping the cache must not drop the resilience with it.
    await getPageBySlug({ slug: 'about', locale: 'en' })

    expect(retrySpy).toHaveBeenCalledTimes(1)
  })

  it('does not retry a preview read', async () => {
    // An editor watching their own edit needs the error now, not after
    // about 7s of backoff.
    await getPageBySlug({ slug: 'about', locale: 'en', preview: true, previewToken: 't' })

    expect(retrySpy).not.toHaveBeenCalled()
  })

  it('leaves a failed translations read for `degrade` to report', async () => {
    // Every page reads this one, and `readTranslations` degrades it rather
    // than failing the render, so a standing fault reported here as well
    // would bill one event per page view beside `degrade`'s one per isolate.
    vi.mocked(createPayloadClient).mockReturnValue({
      findGlobal: vi.fn().mockResolvedValue({ id: 1 }),
    } as never)

    await getWebTranslations({ locale: 'en' })

    expect(retrySpy).toHaveBeenCalledWith(expect.objectContaining({ reportFailure: false }))
  })
})

describe('getRelatedMeditations', () => {
  beforeEach(resetReadState)

  it('maps shaped docs to cards and requests locale + limit on the lecture route', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      fetchResponse(200, {
        docs: [
          {
            id: 141,
            title: 'Meditation for Vishuddhi',
            durationMinutes: 19,
            thumbnailUrl: 'https://imagedelivery.net/acct/abc/public',
            narratorName: 'Sidd',
          },
        ],
        source: 'fallback',
        relevanceCount: 0,
      }),
    )

    vi.stubGlobal('fetch', fetchMock)

    const cards = await getRelatedMeditations({ id: '163', locale: 'en', limit: 6 })

    expect(cards).toEqual([
      {
        id: 141,
        title: 'Meditation for Vishuddhi',
        durationMinutes: 19,
        thumbnailUrl: 'https://imagedelivery.net/acct/abc/public',
        narratorName: 'Sidd',
      },
    ])
    const url = fetchMock.mock.calls[0][0] as string

    expect(url).toContain('/api/lectures/163/related-meditations')
    expect(url).toContain('locale=en')
    expect(url).toContain('limit=6')
  })

  it('drops docs missing a public title or thumbnail (no blank cards / broken images)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        fetchResponse(200, {
          docs: [
            { id: 1, title: '', durationMinutes: 10, thumbnailUrl: 'https://x/y/public' },
            { id: 2, title: 'Ok', durationMinutes: 10, thumbnailUrl: '' },
            { id: 3, title: 'Good', durationMinutes: 12, thumbnailUrl: 'https://x/z/public' },
          ],
        }),
      ),
    )

    const cards = await getRelatedMeditations({ id: '163', locale: 'en' })

    expect(cards?.map((c) => c.id)).toEqual([3])
    // narratorName is optional in the payload. It defaults to '', so the card type holds.
    expect(cards?.[0].narratorName).toBe('')
  })

  it('answers [] for an unknown lecture id (404), which is an answer', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fetchResponse(404, {})))

    expect(await getRelatedMeditations({ id: '999999', locale: 'en' })).toEqual([])
  })

  it('degrades to null (never throws) on a server error, so the route can tell it from []', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fetchResponse(500, {})))

    expect(await getRelatedMeditations({ id: '163', locale: 'en' })).toBeNull()
  })
})

describe('getRelatedLectures', () => {
  beforeEach(resetReadState)

  it('short-circuits to [] without a request when no audiences are configured', async () => {
    const fetchMock = vi.fn()

    vi.stubGlobal('fetch', fetchMock)

    expect(await getRelatedLectures({ id: '142', locale: 'en', audiences: [] })).toEqual([])
    // Defensive. The field is typed required, but before config it can be
    // nullish at runtime (the deploy ships an empty audience set). Guard
    // against it anyway.
    expect(
      await getRelatedLectures({
        id: '142',
        locale: 'en',
        audiences: null as unknown as [],
      }),
    ).toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends audiences (bare ids + populated objects) and maps duration seconds', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      fetchResponse(200, {
        docs: [
          {
            id: 150,
            title: 'Truth Has to Be Experienced',
            duration: 952,
            thumbnailUrl: 'https://img.youtube.com/vi/abc/mqdefault.jpg',
            hlsUrl: 'https://player.vimeo.com/external/1.m3u8',
          },
        ],
        source: 'audience-fallback',
      }),
    )

    vi.stubGlobal('fetch', fetchMock)

    const cards = await getRelatedLectures({
      id: '142',
      locale: 'en',
      // Mixed bare id and populated audience object: both ids sent.
      audiences: [1, { id: 6 } as never],
      limit: 6,
    })

    expect(cards).toEqual([
      {
        id: 150,
        title: 'Truth Has to Be Experienced',
        durationSeconds: 952,
        thumbnailUrl: 'https://img.youtube.com/vi/abc/mqdefault.jpg',
      },
    ])
    const url = fetchMock.mock.calls[0][0] as string

    expect(url).toContain('/api/meditations/142/related-lectures')
    expect(url).toContain('audiences=1,6')
    expect(url).toContain('limit=6')
  })

  it('degrades to null on a server error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fetchResponse(500, {})))

    expect(await getRelatedLectures({ id: '142', locale: 'en', audiences: [1] })).toBeNull()
  })
})

describe('getMeditationSongs', () => {
  beforeEach(resetReadState)

  it('asks the songs route for the locale and keeps only playable tracks', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      fetchResponse(200, {
        docs: [
          { id: 9, title: 'Raga', url: 'https://cdn/a.mp3' },
          { id: 10, title: 'No file', url: '' },
        ],
      }),
    )

    vi.stubGlobal('fetch', fetchMock)

    expect(await getMeditationSongs({ id: '77', locale: 'en' })).toEqual([
      { id: 9, title: 'Raga', url: 'https://cdn/a.mp3' },
    ])
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://sahajcloud.test/api/meditations/77/songs?locale=en',
    )
  })

  it('degrades to voice-only on an unknown meditation id (404)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fetchResponse(404, {})))

    expect(await getMeditationSongs({ id: '999999', locale: 'en' })).toEqual([])
  })
})

describe('every custom-endpoint read', () => {
  beforeEach(resetReadState)

  it.each([
    ['getMeditationSongs', () => getMeditationSongs({ id: '77', locale: 'en' })],
    ['getRelatedMeditations', () => getRelatedMeditations({ id: '163', locale: 'en' })],
    ['getRelatedLectures', () => getRelatedLectures({ id: '142', locale: 'en', audiences: [1] })],
  ])('hands %s a 522 the retry ladder classifies as SERVER, not UNKNOWN', async (_label, read) => {
    // `detectErrorType` falls back to matching `50[0-9]` in the message, which
    // a Cloudflare-origin 5xx never contains. Only the status on the error
    // keeps it retryable.
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fetchResponse(522, {})))

    await read()

    expect(detectErrorType(retried.error)).toBe(ErrorType.SERVER)
  })

  it.each([
    ['getMeditationSongs', (id: string) => getMeditationSongs({ id, locale: 'en' })],
    ['getRelatedMeditations', (id: string) => getRelatedMeditations({ id, locale: 'en' })],
    [
      'getRelatedLectures',
      (id: string) => getRelatedLectures({ id, locale: 'en', audiences: [1] }),
    ],
  ])('reports %s failing once per id per isolate, not once per render', async (label, read) => {
    // Each runs per render and nothing caches it, so a standing upstream
    // fault reported per call would bill one event per page view.
    captureMessage.mockClear()
    retrySpy.mockClear()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fetchResponse(500, {})))

    await read('7001')
    await read('7001')
    await read('7002')

    expect(captureMessage).toHaveBeenCalledTimes(2)
    expect(captureMessage).toHaveBeenCalledWith(
      expect.stringContaining(`${label} failed`),
      expect.objectContaining({ level: 'warning' }),
    )
    // The retry ladder is still owed, and leaves the report to `degrade`.
    expect(retrySpy).toHaveBeenCalledWith({ reportFailure: false })
  })
})

describe('getLecture', () => {
  beforeEach(resetReadState)

  it('turns Payload’s fallback off only where the caller asks', async () => {
    const findByID = vi.fn().mockResolvedValue({ id: 5, type: 'full', title: 'Talk' })

    vi.mocked(createPayloadClient).mockReturnValue({ findByID } as never)

    await getLecture({ id: '5', locale: 'de', fallbackLocale: false })
    await getLecture({ id: '5', locale: 'de' })

    expect(findByID).toHaveBeenCalledTimes(2)
    expect(findByID.mock.calls[0][0]).toMatchObject({ locale: 'de', fallbackLocale: false })
    expect(findByID.mock.calls[1][0].fallbackLocale).toBeUndefined()
  })

  /** A clip whose parent lecture came back as a bare id: no HLS source to play. */
  function orphanClip(id: number) {
    const findByID = vi.fn().mockResolvedValue({ id, type: 'clip', fullLecture: 1 })

    vi.mocked(createPayloadClient).mockReturnValue({ findByID } as never)
  }

  it('reports a clip with no HLS source once per isolate, and logs it every render', async () => {
    // The gap stands until an editor fixes the parent, and this read runs on
    // every render of the clip's page.
    captureMessage.mockClear()
    orphanClip(8001)

    await getLecture({ id: '8001', locale: 'en' })
    await getLecture({ id: '8001', locale: 'fr' })

    expect(captureMessage).toHaveBeenCalledTimes(1)
    expect(captureMessage).toHaveBeenCalledWith(
      'Lecture clip has an unresolved parent (no HLS source)',
      expect.objectContaining({ level: 'warning', tags: { source: 'getLecture' } }),
    )
    expect(console.warn).toHaveBeenCalledTimes(2)
  })

  it('reports a clip it has not seen before', async () => {
    captureMessage.mockClear()

    orphanClip(8002)
    await getLecture({ id: '8002', locale: 'en' })

    orphanClip(8003)
    await getLecture({ id: '8003', locale: 'en' })

    expect(captureMessage).toHaveBeenCalledTimes(2)
  })
})
