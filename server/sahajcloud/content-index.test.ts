import { describe, it, expect, vi, beforeEach } from 'vitest'

// Provide SahajCloud config without a request context, and silence Sentry
// warnings on the degrade paths.
vi.mock('./context', () => ({
  getSahajCloudContext: () => ({ apiKey: 'test-key', baseURL: 'https://sahajcloud.test' }),
}))
vi.mock('@sentry/cloudflare', () => ({
  captureMessage: vi.fn(),
  captureException: vi.fn(),
  addBreadcrumb: vi.fn(),
}))

import * as Sentry from '@sentry/cloudflare'
import { resolveContentIndexBlocks } from './content-index'
import { forgetReportedWarnings } from '@/server/error-utils'
import type { ContentIndexBlockFields } from '@/lib/content/blocks'

const jsonResponse = (docs: unknown[]) =>
  ({ ok: true, status: 200, json: async () => ({ docs }) }) as never

/**
 * Answers the choices read and the meditations read that follows it, so a test can assert the two
 * URLs the resolver really sends.
 */
const choiceResponses = (choices: unknown[], meditations: unknown[]) => (input: unknown) =>
  jsonResponse(String(input).includes('/api/user-choices') ? choices : meditations)

/** A non-OK stub. `clone` is what sahajCloudFetch calls to dump the SahajCloud error body. */
const errorResponse = (status: number) => {
  const response = { ok: false, status, statusText: '', json: async () => ({ errors: [] }) }

  return { ...response, clone: () => response } as never
}

type Block = Pick<ContentIndexBlockFields, 'type' | 'limit' | 'apiEndpoint'>
type Options = Partial<Parameters<typeof resolveContentIndexBlocks>[1]>

/** A page's content holding one block. */
const contentWith = (block: Block) => ({
  root: { children: [{ type: 'block', fields: { blockType: 'content-index', ...block } }] },
})

/** The block's fields once its list is attached. */
async function resolve(block: Block, options: Options = {}): Promise<ContentIndexBlockFields> {
  const content = await resolveContentIndexBlocks(contentWith(block), { locale: 'en', ...options })

  return content.root.children[0].fields as ContentIndexBlockFields
}

/** The URL of one request, decoded: the SDK percent-encodes its brackets. */
const requestedUrl = (spy: { mock: { calls: unknown[][] } }, call = 0) =>
  decodeURIComponent(String(spy.mock.calls[call][0]))

beforeEach(() => {
  forgetReportedWarnings()
  vi.restoreAllMocks()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('resolveContentIndexBlocks, per type', () => {
  it('reads the pages the endpoint names, with a select and the locale, and maps them to cards', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse([{ id: 2, slug: 'about', path: 'about', title: 'About' }]))

    const { resolvedItems: items } = await resolve(
      { type: 'pages', limit: 10, apiEndpoint: '/api/pages?where[tags][in]=wisdom&limit=10' },
      { locale: 'en' },
    )

    expect(items).toHaveLength(1)
    expect(items?.[0].href).toBe('/about')

    const url = requestedUrl(fetchSpy)

    expect(url).toContain('https://sahajcloud.test/api/pages?')
    expect(url).toContain('where[tags][in]=wisdom')
    expect(url).toContain('limit=10')
    expect(url).toContain('select[title]=true')
    expect(url).toContain('locale=en')

    const init = fetchSpy.mock.calls[0][1] as RequestInit
    const auth = (init.headers as Headers).get('Authorization')

    expect(auth).toContain('API-Key test-key')
  })

  it('logs the request, so this read appears in the dev request log like every other', async () => {
    // It was the one SahajCloud read with no `[PayloadCMS]` line, which the
    // debugging workflow in AGENTS.md is written around (#127).
    const logSpy = vi.spyOn(console, 'log')

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse([{ id: 2, slug: 'about', path: 'about', title: 'About' }]),
    )

    await resolve(
      { type: 'pages', limit: 10, apiEndpoint: '/api/pages?limit=10' },
      { locale: 'en' },
    )

    const lines = logSpy.mock.calls
      .map(([first]) => first)
      .filter((line): line is string => typeof line === 'string' && line.startsWith('[PayloadCMS]'))

    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('GET https://sahajcloud.test/api/pages?')
    expect(lines[0]).toMatch(/→ 200$/)
  })

  it('resolves a meditations block in two reads: the choices at the page locale, their meditations at locale=all', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((async (input: unknown) =>
      choiceResponses(
        [{ id: 25, title: '5 min', morningMeditation: 105, eveningMeditation: 106 }],
        [
          { id: 105, title: 'Feel Calm' },
          { id: 106, title: 'Feel Still' },
        ],
      )(input)) as never)

    const { resolvedItems: items } = await resolve(
      {
        type: 'meditations',
        limit: 100,
        // SahajCloud bakes `depth=1` into the endpoint.
        apiEndpoint: '/api/user-choices?where[id][in]=25&depth=1&limit=100',
      },
      { locale: 'fr' },
    )

    expect(items).toEqual([
      expect.objectContaining({ id: 105, title: 'Feel Calm', href: '/meditations/105' }),
      expect.objectContaining({ id: 106, title: 'Feel Still', href: '/meditations/106' }),
    ])
    expect(items?.[0].tags).toEqual([{ id: '25', label: '5 min' }])

    const choicesUrl = requestedUrl(fetchSpy)
    const meditationsUrl = requestedUrl(fetchSpy, 1)

    // The choices carry the page's locale, because their titles are localized, and `depth=0`
    // leaves every slot a bare id for the second read. The baked-in depth is not sent.
    expect(choicesUrl).toContain('https://sahajcloud.test/api/user-choices?')
    expect(choicesUrl).toContain('where[id][in]=25')
    expect(choicesUrl).toContain('locale=fr')
    expect(choicesUrl).toContain('depth=0')
    expect(choicesUrl).not.toContain('depth=1')
    expect(choicesUrl).toContain('select[morningMeditation]=true')

    // The meditations go by id at `locale=all`, the one spelling SahajCloud's locale filter is
    // exempt from. The SDK spells the `in` clause with indices, so read it decoded.
    expect(meditationsUrl).toContain('https://sahajcloud.test/api/meditations?')
    expect(meditationsUrl).toContain('locale=all')
    expect(meditationsUrl).toContain('where[id][in][0]=105')
    expect(meditationsUrl).toContain('where[id][in][1]=106')
    expect(meditationsUrl).not.toContain('locale=en')
  })

  it('drops an unpublished or missing slot meditation, and one with no public title, reporting each once', async () => {
    vi.mocked(Sentry.captureMessage).mockClear()

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    vi.spyOn(globalThis, 'fetch').mockImplementation((async (input: unknown) =>
      choiceResponses(
        [
          {
            id: 25,
            title: '5 min',
            morningMeditation: 105,
            afternoonMeditation: 106,
            eveningMeditation: 107,
          },
        ],
        [
          { id: 105, title: 'Feel Calm' },
          // 106 is absent: SahajCloud's access config filters a client read to published
          // documents, so a draft and a deleted meditation arrive the same way, as a missing id.
          // 107 is published, but `title` is a virtual upstream fallback that can be null.
          { id: 107, title: null },
        ],
      )(input)) as never)

    const block: ContentIndexBlockFields = {
      type: 'meditations',
      limit: 100,
      apiEndpoint: '/api/user-choices?where[id][in]=25&limit=100',
    }

    expect((await resolve(block)).resolvedItems).toEqual([
      expect.objectContaining({ id: 105, title: 'Feel Calm' }),
    ])
    // A second render: every gap logs again, and reports nothing new.
    expect((await resolve(block)).resolvedItems).toHaveLength(1)

    // The block renders on every page view, so each gap bills one Sentry event and logs every
    // occurrence: the unreachable slot and the untitled one.
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(2)
    expect(warn).toHaveBeenCalledTimes(4)
  })

  it('retries a 5xx choices read and does not retry a 4xx', async () => {
    vi.useFakeTimers()

    try {
      forgetReportedWarnings()

      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(errorResponse(503))
      const block: ContentIndexBlockFields = {
        type: 'pages',
        limit: 10,
        apiEndpoint: '/api/pages?limit=10',
      }
      const retried = resolve(block)

      await vi.advanceTimersByTimeAsync(30_000)
      expect((await retried).resolvedItems).toEqual([])
      // `withRetry`'s three attempts: a 5xx is the outage a retry exists for.
      expect(fetchSpy).toHaveBeenCalledTimes(3)

      forgetReportedWarnings()
      fetchSpy.mockClear().mockResolvedValue(errorResponse(404))

      expect((await resolve(block)).resolvedItems).toEqual([])
      // A 4xx is an answer, not an outage: retrying it spends the ladder for nothing.
      expect(fetchSpy).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('passes the site audiences to the lectures feed and routes cards to /lectures/:id', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse([{ id: 3, title: 'Lecture', thumbnail: null }]))

    const { resolvedItems: items } = await resolve(
      { type: 'lectures', limit: 100, apiEndpoint: '/api/lectures/for-audience?limit=100' },
      { locale: 'fr', audiences: [1, { id: 2 } as never] },
    )

    expect(items?.[0].href).toBe('/lectures/3')

    const url = requestedUrl(fetchSpy)

    expect(url).toContain('audiences=1,2')
    expect(url).toContain('limit=100')
    expect(url).toContain('locale=fr')
  })

  it('renders the page with an empty list when a 200 answer carries no docs', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
    } as never)

    const { resolvedItems } = await resolve(
      { type: 'lectures', limit: 100, apiEndpoint: '/api/lectures/for-audience?limit=100' },
      { audiences: [1] },
    )

    expect(resolvedItems).toEqual([])
  })

  it('degrades to [] on a non-200 (e.g. a malformed endpoint), reporting once per isolate', async () => {
    vi.mocked(Sentry.captureMessage).mockClear()
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(errorResponse(400))

    const block: ContentIndexBlockFields = {
      type: 'lectures',
      limit: 100,
      apiEndpoint: '/api/lectures/for-audience?limit=100',
    }

    expect((await resolve(block, { audiences: [1] })).resolvedItems).toEqual([])
    expect((await resolve(block, { audiences: [1] })).resolvedItems).toEqual([])

    // This read runs per render and nothing caches it, so an upstream failure
    // that stands must not bill one Sentry event per page view.
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)
  })

  it('bills one Sentry event per block type and status, and logs every failure', async () => {
    vi.mocked(Sentry.captureMessage).mockClear()

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const block = {
      type: 'lectures',
      limit: 100,
      apiEndpoint: '/api/lectures/for-audience?limit=100',
    } as const

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(errorResponse(400))

    await resolve(block, { audiences: [1] })
    await resolve(block, { audiences: [1] })

    // The block renders on every page view, so a bare capture bills one event
    // per visitor for a single upstream fault.
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledTimes(2)
  })

  it('attaches no list, without fetching, when a lectures block has no audiences', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    const { resolvedItems: items } = await resolve({
      type: 'lectures',
      limit: 100,
      apiEndpoint: '/api/lectures/for-audience?limit=100',
    })

    expect(items).toBeUndefined()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('attaches no list when the block has no apiEndpoint', async () => {
    expect((await resolve({ type: 'pages', limit: 10 })).resolvedItems).toBeUndefined()
  })

  it('attaches no list, reporting once per type, on a type SahajCloud publishes and this build cannot query', async () => {
    vi.mocked(Sentry.captureMessage).mockClear()

    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const block = {
      type: 'something-newer',
      limit: 10,
      apiEndpoint: '/api/something-newer?limit=10',
    } as unknown as ContentIndexBlockFields

    expect((await resolve(block)).resolvedItems).toBeUndefined()
    expect((await resolve(block)).resolvedItems).toBeUndefined()
    expect(fetchSpy).not.toHaveBeenCalled()

    // Once per isolate per type: a type nobody has shipped stands until someone
    // does, so an event per page view would bill the quota for the whole gap.
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)

    const [, options] = vi.mocked(Sentry.captureMessage).mock.calls[0]

    expect(options).toMatchObject({
      level: 'warning',
      extra: { type: 'something-newer' },
    })
  })

  it('maps songs to playable tracks and populates album/artwork/tags', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse([
        {
          id: 9,
          title: 'Raga',
          url: 'https://cdn/audio.mp3',
          duration: 212,
          album: { id: 1, artist: 'Nightingale', artwork: { id: 2, url: 'https://cdn/art.jpg' } },
          tags: [{ id: 5, slug: 'strings', title: 'Strings' }],
        },
      ]),
    )

    const { resolvedTracks: tracks } = await resolve(
      { type: 'songs', limit: 10, apiEndpoint: '/api/songs?limit=10' },
      {},
    )

    expect(tracks).toEqual([
      {
        url: 'https://cdn/audio.mp3',
        title: 'Raga',
        credit: 'Nightingale',
        creditURL: '',
        thumbnailURL: 'https://cdn/art.jpg',
        duration: 212,
        tags: [{ id: 'strings', label: 'Strings' }],
      },
    ])

    const url = requestedUrl(fetchSpy)

    expect(url).toContain('select[url]=true')
    // Unselected, the row comes back without a duration and prints no length.
    expect(url).toContain('select[duration]=true')
    expect(url).toContain('populate[albums][artwork]=true')
    expect(url).toContain('depth=2')
    // `url` and `thumbnailURL` are upload virtuals derived from `filename`.
    // Without it selected, SahajCloud returns them null, and every track drops.
    expect(url).toContain('select[filename]=true')
    expect(url).toContain('populate[images][filename]=true')
  })
})

describe('resolveContentIndexBlocks', () => {
  it('keeps every filter and the sort of the endpoint SahajCloud composes', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([]))

    await resolve({
      type: 'user-choices',
      limit: 14,
      apiEndpoint:
        '/api/user-choices?where[type][in]=mood,goal&where[isFeatured][equals]=true' +
        '&where[isParent][equals]=false&sort=order,id&limit=14',
    })

    const url = requestedUrl(fetchSpy)

    expect(url).toContain('where[type][in]=mood,goal')
    expect(url).toContain('where[isFeatured][equals]=true')
    expect(url).toContain('where[isParent][equals]=false')
    expect(url).toContain('sort=order,id')
    expect(url).toContain('limit=14')
  })

  it('attaches resolvedItems on a clone without mutating the input', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse([{ id: 2, slug: 'about', path: 'about', title: 'About' }]),
    )

    const content = {
      root: {
        children: [
          {
            type: 'block',
            fields: {
              blockType: 'content-index',
              id: 'ci1',
              type: 'pages',
              limit: 10,
              apiEndpoint: '/api/pages?limit=10',
            },
          },
          { type: 'block', fields: { blockType: 'quote', id: 'q', text: 'hi' } },
        ],
      },
    }

    const resolved = await resolveContentIndexBlocks(content, { locale: 'en' })

    // The caller's own object is never mutated.
    const original = content.root.children[0].fields as ContentIndexBlockFields

    expect(original.resolvedItems).toBeUndefined()

    const cloned = (resolved as typeof content).root.children[0].fields as ContentIndexBlockFields

    expect(cloned.resolvedItems).toHaveLength(1)
    expect(cloned.resolvedItems?.[0].href).toBe('/about')
  })

  it('attaches resolvedTracks (not resolvedItems) for a songs block', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse([{ id: 9, title: 'Raga', url: 'https://cdn/a.mp3', album: 1, tags: [] }]),
    )

    const content = {
      root: {
        children: [
          {
            type: 'block',
            fields: {
              blockType: 'content-index',
              id: 'ci-songs',
              type: 'songs',
              limit: 10,
              apiEndpoint: '/api/songs?limit=10',
            },
          },
        ],
      },
    }

    const resolved = await resolveContentIndexBlocks(content, { locale: 'en' })
    const fields = (resolved as typeof content).root.children[0].fields as ContentIndexBlockFields

    expect(fields.resolvedTracks).toHaveLength(1)
    expect(fields.resolvedTracks?.[0].url).toBe('https://cdn/a.mp3')
    expect(fields.resolvedItems).toBeUndefined()
  })

  it('attaches resolvedChoices and resolvedSlot for a user-choices block', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((async (input: unknown) =>
      choiceResponses(
        [
          {
            id: 4,
            type: 'mood',
            title: 'Calm',
            color: '#0f766e',
            url: 'https://assets.sydevelopers.com/calm.svg',
            morningMeditation: 105,
          },
        ],
        [{ id: 105, title: 'Feel Calm' }],
      )(input)) as never)

    const content = {
      root: {
        children: [
          {
            type: 'block',
            fields: {
              blockType: 'content-index',
              id: 'ci-choices',
              type: 'user-choices',
              limit: 10,
              apiEndpoint: '/api/user-choices?where[isFeatured][equals]=true&limit=10',
            },
          },
        ],
      },
    }

    const resolved = await resolveContentIndexBlocks(content, { locale: 'en' })
    const fields = (resolved as typeof content).root.children[0].fields as ContentIndexBlockFields

    expect(fields.resolvedChoices).toEqual([
      {
        id: '4',
        title: 'Calm',
        color: '#0f766e',
        iconUrl: 'https://assets.sydevelopers.com/calm.svg',
        slots: { morning: '/meditations/105' },
      },
    ])
    // No Workers request in a unit render, so there is no zone to resolve a slot from.
    expect(fields.resolvedSlot).toBeNull()
    expect(fields.resolvedItems).toBeUndefined()

    const choicesUrl = requestedUrl(fetchSpy)

    // An upload's `url` is a virtual field derived from `filename`: selecting `url` alone
    // returns null and every icon drops.
    expect(choicesUrl).toContain('select[url]=true')
    expect(choicesUrl).toContain('select[filename]=true')
    expect(choicesUrl).toContain('select[color]=true')
    expect(choicesUrl).toContain('select[eveningMeditation]=true')
    expect(choicesUrl).not.toContain('nightMeditation')
    expect(choicesUrl).toContain('depth=0')
  })

  it('resolves a block of an unknown type instead of failing the whole page render', async () => {
    const content = {
      root: {
        children: [
          {
            type: 'block',
            fields: {
              blockType: 'content-index',
              id: 'ci-newer',
              type: 'something-newer',
              limit: 10,
              apiEndpoint: '/api/something-newer?limit=10',
            },
          },
        ],
      },
    }

    // `pages/[slug]/+data.ts` awaits this with no try, so a throw here is a 500
    // on every page holding the block.
    const resolved = await resolveContentIndexBlocks(content, { locale: 'en' })
    const fields = (resolved as typeof content).root.children[0].fields as ContentIndexBlockFields

    // `blockConverters` renders nothing for a missing list, so the page is whole.
    expect(fields.resolvedItems).toBeUndefined()
  })

  it('returns the same content untouched when there are no content-index blocks', async () => {
    const content = {
      root: { children: [{ type: 'block', fields: { blockType: 'quote', id: 'q', text: 'hi' } }] },
    }

    expect(await resolveContentIndexBlocks(content, { locale: 'en' })).toBe(content)
  })
})
