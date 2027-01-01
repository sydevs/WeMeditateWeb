import { describe, it, expect, vi, beforeEach } from 'vitest'
import { z } from 'zod'
import {
  sahajCloudFetch,
  sahajCloudFetchList,
  sahajCloudFetchOptional,
  SahajCloudResponseError,
  fetchWithErrorDetails,
} from './fetch'
import { detectErrorType, ErrorType, SchemaMismatchError } from '@/lib/errors/error-type'
import * as Sentry from '@sentry/cloudflare'

vi.mock('@sentry/cloudflare', () => ({
  captureMessage: vi.fn(),
  captureException: vi.fn(),
  addBreadcrumb: vi.fn(),
}))

/** A schema that accepts whatever the test is not checking. */
const ANY = z.unknown()

vi.mock('./context', () => ({
  getSahajCloudContext: () => ({ apiKey: 'test-key', baseURL: 'https://sahajcloud.test' }),
}))

beforeEach(() => {
  vi.restoreAllMocks()
  vi.mocked(Sentry.captureMessage).mockClear()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('sahajCloudFetch', () => {
  it('resolves the path against the SahajCloud base URL and signs the request', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}', { status: 200 }))

    await sahajCloudFetch('/api/atlas/seo?route=%2Fgb', 'getAtlasSeo(/gb)', ANY)

    const [url, init] = fetchSpy.mock.calls[0]

    expect(url).toBe('https://sahajcloud.test/api/atlas/seo?route=%2Fgb')
    expect((init as RequestInit).headers).toEqual({ Authorization: 'clients API-Key test-key' })
  })

  it('logs every request in the form the debugging workflow reads', async () => {
    const logSpy = vi.spyOn(console, 'log')

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }))

    await sahajCloudFetch('/api/pages?limit=1', 'read', ANY)

    expect(logSpy).toHaveBeenCalledWith(
      '[PayloadCMS] GET https://sahajcloud.test/api/pages?limit=1 → 200',
    )
  })

  it('returns the parsed body on an OK response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ docs: [{ id: 1 }] }), { status: 200 }),
    )

    expect(await sahajCloudFetch('/api/pages', 'read', ANY)).toEqual({ docs: [{ id: 1 }] })
  })

  it('throws a labelled SahajCloudResponseError on a non-OK response, and dumps the body', async () => {
    const errorSpy = vi.spyOn(console, 'error')

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ errors: [{ message: 'select is required' }] }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const error = await sahajCloudFetch('/api/pages', 'getPages()', ANY).catch((thrown) => thrown)

    expect(error).toBeInstanceOf(SahajCloudResponseError)
    expect((error as SahajCloudResponseError).message).toBe('getPages() failed: 400')
    expect((error as SahajCloudResponseError).status).toBe(400)
    expect(errorSpy).toHaveBeenCalledWith(
      '[PayloadCMS] Error response:',
      expect.objectContaining({ body: { errors: [{ message: 'select is required' }] } }),
    )
  })

  it('throws on a 404 and dumps its body, because no caller here answers one', async () => {
    const errorSpy = vi.spyOn(console, 'error')

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ errors: [] }), { status: 404 }),
    )

    await expect(sahajCloudFetch('/api/pages?where=…', 'contentIndex', ANY)).rejects.toBeInstanceOf(
      SahajCloudResponseError,
    )
    expect(errorSpy).toHaveBeenCalled()
  })

  it.each(['@evil.example/api/pages', '//evil.example/api/pages', 'api/pages'])(
    'refuses %s rather than sign a request it cannot place on the SahajCloud origin',
    async (path) => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch')

      // `https://sahajcloud.test` + `@evil.example/…` parses with `sahajcloud.test` as
      // userinfo and `evil.example` as the host, which would hand the API key
      // to whoever answers there.
      await expect(sahajCloudFetch(path, 'read', ANY)).rejects.toThrow('site-relative path')
      expect(fetchSpy).not.toHaveBeenCalled()
    },
  )
})

describe('sahajCloudFetchOptional', () => {
  it('answers a 404 with null, and stays quiet, because the caller treats one as an answer', async () => {
    const errorSpy = vi.spyOn(console, 'error')

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ errors: [] }), { status: 404 }),
    )

    expect(
      await sahajCloudFetchOptional('/api/meditations/999/songs', 'getMeditationSongs(999)', ANY),
    ).toBe(null)

    // The request line still records it. Dumping a body here would buffer one
    // on a hot path and make an ordinary stale link look like a fault.
    expect(errorSpy).not.toHaveBeenCalled()
  })

  it('still throws every other non-OK response, so the retry ladder runs', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 522 }))

    const error = await sahajCloudFetchOptional('/api/atlas/seo', 'getAtlasSeo(/gb)', ANY).catch(
      (thrown) => thrown,
    )

    expect(error).toBeInstanceOf(SahajCloudResponseError)
    expect((error as SahajCloudResponseError).status).toBe(522)
  })

  it('returns the parsed body on an OK response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ id: 5 }), { status: 200 }),
    )

    expect(await sahajCloudFetchOptional('/api/atlas/seo', 'getAtlasSeo(/gb)', ANY)).toEqual({
      id: 5,
    })
  })

  it('signs with the key it is given, and with the context key without one', async () => {
    // A fresh Response per call: one body cannot be read twice.
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => new Response('{}', { status: 200 }))

    await sahajCloudFetchOptional('/api/atlas/seo', 'getAtlasSeo(/gb)', ANY, {
      apiKey: 'atlas-key',
    })
    await sahajCloudFetchOptional('/api/atlas/seo', 'getAtlasSeo(/gb)', ANY)

    expect(fetchSpy.mock.calls.map(([, init]) => (init as RequestInit).headers)).toEqual([
      { Authorization: 'clients API-Key atlas-key' },
      { Authorization: 'clients API-Key test-key' },
    ])
  })
})

const answering = (body: unknown, status = 200) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }))

describe('the schema every read is given', () => {
  const song = z.object({ id: z.number(), url: z.string().min(1) })

  it('answers the checked body, with the keys the schema does not name stripped', async () => {
    answering({ id: 5, url: 'https://cdn/a.mp3', internalLabel: 'do not ship' })

    expect(await sahajCloudFetch('/api/songs/5', 'getSong(5)', song)).toEqual({
      id: 5,
      url: 'https://cdn/a.mp3',
    })
  })

  it('throws a SchemaMismatchError naming the endpoint and the failing paths', async () => {
    answering({ id: 'five', url: '' })

    const error = await sahajCloudFetch('/api/songs/5', 'getSong(5)', song).catch((t) => t)

    expect(error).toBeInstanceOf(SchemaMismatchError)
    expect((error as Error).message).toContain('getSong(5)')
    expect((error as Error).message).toContain('id, url')
  })

  it('is never retried: the answer was OK, so a second request fetches the same bytes', async () => {
    // The failing paths can read as a 5xx (`urls.503.loc`), which the message
    // patterns would call SERVER, so the classification is structural.
    expect(detectErrorType(new SchemaMismatchError('getAtlasSitemapUrls', ['urls.503.loc']))).toBe(
      ErrorType.CLIENT,
    )
  })
})

describe('sahajCloudFetchList', () => {
  const row = z.object({ id: z.number(), title: z.string().min(1) })

  it('keeps every row that matches', async () => {
    answering({
      docs: [
        { id: 1, title: 'A' },
        { id: 2, title: 'B' },
      ],
    })

    expect(await sahajCloudFetchList('/api/x', 'read', row)).toEqual([
      { id: 1, title: 'A' },
      { id: 2, title: 'B' },
    ])
  })

  it('drops one malformed row, keeps the rest, and reports the drop once', async () => {
    answering({
      docs: [
        { id: 1, title: 'A' },
        { id: 2, title: '' },
        { id: 3, title: 'C' },
      ],
    })

    expect(await sahajCloudFetchList('/api/x', 'read', row)).toEqual([
      { id: 1, title: 'A' },
      { id: 3, title: 'C' },
    ])
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1)
    expect(vi.mocked(Sentry.captureMessage).mock.calls[0][1]).toMatchObject({
      level: 'warning',
      extra: expect.objectContaining({ returned: 3, dropped: 1 }),
    })
  })

  it('stays quiet when every row matches', async () => {
    answering({ docs: [{ id: 1, title: 'A' }] })

    await sahajCloudFetchList('/api/x', 'read', row)

    expect(Sentry.captureMessage).not.toHaveBeenCalled()
  })

  it('fails on a body carrying no list, which otherwise reads as nothing to show', async () => {
    // #123: a shape that drifted must never look like a client owning no subtree.
    answering({ generated: '2027-01-01T00:00:00.000Z' })

    await expect(
      sahajCloudFetchList('/api/x', 'read', row, { rows: 'urls' }),
    ).rejects.toBeInstanceOf(SchemaMismatchError)
  })

  it('fails where rows arrived and none could be read, which would read as an empty list', async () => {
    answering({ docs: [{ id: 1, name: 'A' }] })

    await expect(sahajCloudFetchList('/api/x', 'read', row)).rejects.toBeInstanceOf(
      SchemaMismatchError,
    )
  })

  it('reads the rows from the property it is given', async () => {
    answering({ urls: [{ id: 1, title: 'A' }], docs: [{ id: 9, title: 'Z' }] })

    expect(await sahajCloudFetchList('/api/x', 'read', row, { rows: 'urls' })).toEqual([
      { id: 1, title: 'A' },
    ])
  })

  it('answers no rows for a 404 only where the caller says one is an answer', async () => {
    answering({ errors: [] }, 404)

    expect(await sahajCloudFetchList('/api/x', 'read', row, { emptyOn404: true })).toEqual([])
    await expect(sahajCloudFetchList('/api/x', 'read', row)).rejects.toBeInstanceOf(
      SahajCloudResponseError,
    )
  })
})

describe('fetchWithErrorDetails', () => {
  it('dumps a 404 body by default, which is how the SDK collection reads see one', async () => {
    const errorSpy = vi.spyOn(console, 'error')

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ errors: [{ message: 'The requested resource was not found.' }] }),
        {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    )

    // Only `sahajCloudFetchOptional` asks for a quiet 404. A collection read reaching this
    // wrapper through the SDK has no caller-side 404 policy, so its body is
    // the only record of which read missed.
    await fetchWithErrorDetails('https://sahajcloud.test/api/pages/missing')

    expect(errorSpy).toHaveBeenCalledWith(
      '[PayloadCMS] Error response:',
      expect.objectContaining({
        body: { errors: [{ message: 'The requested resource was not found.' }] },
      }),
    )
  })

  it('bounds a read with a timeout signal, and keeps one the caller passed', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}', { status: 200 }))
    const own = new AbortController().signal

    await fetchWithErrorDetails('https://sahajcloud.test/api/pages')
    await fetchWithErrorDetails('https://sahajcloud.test/api/pages', { signal: own })

    expect(fetchSpy.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal)
    expect(fetchSpy.mock.calls[1][1]?.signal).toBe(own)
  })

  it('gives a write a longer bound than a read, so a submission is not cut mid-flight', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }))

    const timeoutSpy = vi
      .spyOn(AbortSignal, 'timeout')
      .mockReturnValue(new AbortController().signal)

    await fetchWithErrorDetails('https://sahajcloud.test/api/pages')
    await fetchWithErrorDetails('https://sahajcloud.test/api/user-submissions', { method: 'POST' })
    await fetchWithErrorDetails('https://sahajcloud.test/api/user-submissions', { method: 'post' })

    const [read, write, lowercased] = timeoutSpy.mock.calls.map(([ms]) => ms)

    expect(read).toBe(15_000)
    expect(write).toBe(30_000)
    // The method is whatever the caller wrote. `post` is the same write.
    expect(lowercased).toBe(30_000)
  })
})

describe('SahajCloudResponseError', () => {
  it('keeps a Cloudflare-origin 522 retryable, which a plain Error does not', async () => {
    expect(detectErrorType(new SahajCloudResponseError('read failed: 522', 522))).toBe(
      ErrorType.SERVER,
    )
    expect(detectErrorType(new Error('read failed: 522'))).toBe(ErrorType.UNKNOWN)
  })

  it('classifies a 4xx as CLIENT, so a 403 never spends the retry ladder', async () => {
    expect(detectErrorType(new SahajCloudResponseError('read failed: 403', 403))).toBe(
      ErrorType.CLIENT,
    )
  })
})
