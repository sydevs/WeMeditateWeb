/**
 * What `entry.ts` hands `withSentry`: the Sentry options, and the Worker handler. Photon's `apply`
 * stands in for the page catch-all and the SDK is stubbed, so the handler is the real Hono app.
 */

import { describe, it, expect, vi } from 'vitest'
import type { CloudflareOptions, ErrorEvent, Event } from '@sentry/cloudflare'
import type { Hono } from 'hono'

const { withSentry } = vi.hoisted(() => ({ withSentry: vi.fn() }))

// Stands in for `@universal-middleware/hono`'s `applyCatchAll`: one `app.all` catch-all whose
// universal router answers `vike-photon`'s GET-only page handler and otherwise falls through to
// Hono's 404. The real `apply` imports a `virtual:photon:*` module no test run can resolve.
vi.mock('@photonjs/hono', () => ({
  apply: (app: Hono) =>
    app.all('/*', async (c, next) => {
      if (c.req.raw.method !== 'GET') return next()

      const { pathname } = new URL(c.req.url)

      if (pathname === '/moved') return c.redirect('/', 301)
      if (pathname === '/missing') return c.html('<html>gone</html>', 404)

      return c.html('<html>page</html>', 200, { 'Cache-Control': 'public, max-age=600' })
    }),
  serve: (app: Hono) => ({ fetch: app.fetch }),
}))
vi.mock('@sentry/cloudflare', () => ({ withSentry }))

await import('./entry')

// ⚠ Read at import time. Vitest clears every mock's recorded calls before each
// test (`clearMocks`, on by default since 5.0), and `entry.ts` calls
// `withSentry` once, as it loads.
const optionsFor = withSentry.mock.calls[0][0] as (env: { SENTRY_DSN: string }) => CloudflareOptions

/** The Worker handler `entry.ts` wraps: the Hono app, with every middleware and route on it. */
const handler = withSentry.mock.calls[0][1] as { fetch: (request: Request) => Promise<Response> }

/** The options `entry.ts` hands `withSentry`, for the given Worker env. */
function serverOptions(): CloudflareOptions {
  return optionsFor({
    SENTRY_DSN: 'https://k@sentry.test/1',
  })
}

/**
 * An event shaped the way the SDK builds one: the token in the URL and the
 * query string, every inbound header verbatim, and the POST body attached.
 */
function eventWithCredentials(): ErrorEvent {
  return {
    type: undefined,
    request: {
      url: 'https://wemeditate.com/about?live-preview=tok123&scope=pages',
      query_string: 'live-preview=tok123&scope=pages',
      headers: {
        'x-sahajcloud-preview-secret': 'tok123',
        'x-turnstile-token': 'captcha456',
        authorization: 'clients API-Key apikey789',
        'user-agent': 'Mozilla/5.0',
      },
      data: {
        senderEmail: 'visitor@example.com',
        submissionData: [{ field: 'name', value: 'Ada' }],
      },
    },
  } as ErrorEvent
}

describe('server Sentry', () => {
  it('reads the DSN from the Worker env and keeps the live-preview token out of an event', () => {
    const options = serverOptions()
    const event = options.beforeSend?.(eventWithCredentials(), {}) as ErrorEvent

    expect(options.dsn).toBe('https://k@sentry.test/1')
    expect(event.request?.url).toBe('https://wemeditate.com/about?scope=pages')
    expect(JSON.stringify(event)).not.toContain('tok123')
  })

  it('filters every credential header, which Sentry attaches verbatim', () => {
    // `requestDataIntegration` copies the inbound headers onto the event and
    // strips only `cookie` and the IP headers, so these three arrive in full.
    const event = serverOptions().beforeSend?.(eventWithCredentials(), {}) as ErrorEvent
    const headers = event.request?.headers

    expect(headers?.['x-sahajcloud-preview-secret']).toBe('[Filtered]')
    expect(headers?.['x-turnstile-token']).toBe('[Filtered]')
    expect(headers?.authorization).toBe('[Filtered]')
    // A header that is not a credential still reaches Sentry — the point is to
    // keep the event useful.
    expect(headers?.['user-agent']).toBe('Mozilla/5.0')
    expect(JSON.stringify(event)).not.toContain('captcha456')
    expect(JSON.stringify(event)).not.toContain('apikey789')
  })

  it('drops the request body, which carries a visitor submission', () => {
    // `httpServerIntegration` buffers every non-GET body onto the scope
    // regardless of `sendDefaultPii`, and `requestDataIntegration` reads it
    // back unconditionally. `POST /api/submissions` is a name and an email.
    const event = serverOptions().beforeSend?.(eventWithCredentials(), {}) as ErrorEvent

    expect(event.request?.data).toBeUndefined()
    expect(JSON.stringify(event)).not.toContain('visitor@example.com')
    expect(JSON.stringify(event)).not.toContain('Ada')
  })

  it('scrubs a transaction too, which `beforeSend` never sees', () => {
    // `tracesSampleRate` comes from `SENTRY_TRACES_SAMPLE_RATE` in the Worker
    // env, so tracing can be enabled from the Cloudflare dashboard alone.
    const options = serverOptions()
    const transaction = { ...eventWithCredentials(), type: 'transaction' } as Event
    const event = options.beforeSendTransaction?.(transaction as never, {}) as Event

    expect(event.request?.url).toBe('https://wemeditate.com/about?scope=pages')
    expect(JSON.stringify(event)).not.toContain('tok123')
    expect(JSON.stringify(event)).not.toContain('captcha456')
  })
})

describe('a HEAD request', () => {
  /** The response to `method` at `path`, through the Worker handler `entry.ts` exports. */
  function request(path: string, method: 'GET' | 'HEAD'): Promise<Response> {
    return handler.fetch(new Request(`https://wemeditate.com${path}`, { method }))
  }

  it('answers a page with the GET status and headers, and no body', async () => {
    const head = await request('/about-meditation', 'HEAD')
    const get = await request('/about-meditation', 'GET')

    expect(head.status).toBe(get.status)
    expect(head.status).toBe(200)
    expect(head.headers.get('content-type')).toBe(get.headers.get('content-type'))
    expect(head.headers.get('cache-control')).toBe('public, max-age=600')
    expect(await head.text()).toBe('')
  })

  it("answers a missing page with the rendered 404, not Hono's own", async () => {
    const head = await request('/missing', 'HEAD')
    const get = await request('/missing', 'GET')

    // Hono's `notFound` answers 404 too, in `text/plain`. The content type is what tells a page
    // that rendered its own 404 from a page that never ran.
    expect(head.status).toBe(404)
    expect(head.headers.get('content-type')).toBe(get.headers.get('content-type'))
    expect(await head.text()).toBe('')
  })

  it('keeps the redirect status and Location the GET sends', async () => {
    const head = await request('/moved', 'HEAD')
    const get = await request('/moved', 'GET')

    expect(head.status).toBe(301)
    expect(head.headers.get('location')).toBe(get.headers.get('location'))
  })

  it('carries the live-preview headers, which keep a draft out of a cache', async () => {
    const res = await request('/about-meditation?live-preview=tok123', 'HEAD')

    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(res.headers.get('x-robots-tag')).toBe('noindex')
    expect(res.headers.get('referrer-policy')).toBe('no-referrer')
  })

  it('leaves a GET with its body', async () => {
    const res = await request('/about-meditation', 'GET')

    expect(res.status).toBe(200)
    expect(await res.text()).toContain('<html>page</html>')
  })
})
