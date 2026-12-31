/** Tests for PayloadCMS REST API client utilities */

import { describe, it, expect, vi, afterEach } from 'vitest'
import { PayloadSDKError } from '@payloadcms/sdk'
import { createPayloadClient } from './payload-client'
import { detectErrorType, ErrorType } from '@/lib/errors/error-type'

// createPayloadClient reads its defaults from the request context, which does
// not exist under Vitest. Shape checked against server/sahajcloud/context.ts.
vi.mock('./context', () => ({
  getSahajCloudContext: () => ({
    apiKey: 'test-key',
    baseURL: 'https://sahajcloud.test',
  }),
}))

/**
 * Pins the upstream contract this client depends on: @payloadcms/sdk throws on
 * a non-OK response instead of resolving `undefined`. The repo carried a
 * `validateSDKResponse` guard for the era when it did not (payload#14495).
 */
describe('a non-OK SahajCloud response', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  /** Stubs global fetch with one non-OK JSON response, and silences the client's logging. */
  function stubSahajCloudResponse(status: number, body: unknown) {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify(body), {
            status,
            headers: { 'Content-Type': 'application/json' },
          }),
      ),
    )
  }

  it('rejects with a PayloadSDKError instead of resolving undefined', async () => {
    stubSahajCloudResponse(400, { errors: [{ message: 'The following field is invalid: select' }] })

    const client = createPayloadClient()
    const read = client.findGlobal({ slug: 'wm-web-config' })

    await expect(read).rejects.toBeInstanceOf(PayloadSDKError)
    await expect(read).rejects.toThrow('The following field is invalid: select')
  })

  it('carries the HTTP status, so error-utils classifies it', async () => {
    stubSahajCloudResponse(503, { errors: [{ message: 'Service Unavailable' }] })

    const client = createPayloadClient()
    const error = await client.findGlobal({ slug: 'wm-web-config' }).catch((e: unknown) => e)

    expect((error as PayloadSDKError).status).toBe(503)
    expect(detectErrorType(error)).toBe(ErrorType.SERVER)
  })
})

/**
 * Pins how a read turns Payload's fallback to English off: the SDK spells `false` (which its type
 * admits) as `fallback-locale=false`, a locale code, so `'none'` is the only spelling that works.
 */
describe('a read with the locale fallback off', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  async function urlOfRead(fallbackLocale: unknown) {
    const fetchMock = vi.fn(async () => new Response('{"id":1}', { status: 200 }))

    vi.stubGlobal('fetch', fetchMock)
    await createPayloadClient().findByID({
      collection: 'lectures',
      id: '1',
      locale: 'de',
      fallbackLocale: fallbackLocale as never,
    })

    return new URL((fetchMock.mock.calls[0] as unknown as [string])[0])
  }

  it('sends fallback-locale=none, which Payload reads as no fallback', async () => {
    const url = await urlOfRead('none')

    expect(url.searchParams.get('locale')).toBe('de')
    expect(url.searchParams.get('fallback-locale')).toBe('none')
  })

  it('spells false as a locale code, so the string is the only spelling that works', async () => {
    expect((await urlOfRead(false)).searchParams.get('fallback-locale')).toBe('false')
  })
})
