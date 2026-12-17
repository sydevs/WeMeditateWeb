/**
 * The server's Sentry options, and which handler answers a request. The adapter and the SDK are
 * stubbed, so this reads what `+server.ts` hands each of them, and drives the app it built.
 */

import { describe, it, expect, vi } from 'vitest'
import type { Hono } from 'hono'
import type { CloudflareOptions, ErrorEvent, Event } from '@sentry/cloudflare'

const { withSentry, vike, PAGE } = vi.hoisted(() => ({
  withSentry: vi.fn(),
  vike: { app: null as Hono | null },
  PAGE: 'stand-in for the page handler',
}))

// A stand-in on `app.notFound()`, where the real adapter mounts Vike's page handler, so the
// spec can tell which handler answered. Reproducing the adapter's own startup check instead
// would only give that rule a copy to drift from, and it throws on `pnpm dev` and `pnpm build`.
vi.mock('@vikejs/hono', () => ({
  default: (app: Hono) => {
    vike.app = app
    app.notFound(() => new Response(PAGE, { status: 404 }))
  },
}))
vi.mock('@sentry/cloudflare', () => ({ withSentry }))

await import('./+server')

// ⚠ Read at import time. Vitest clears every mock's recorded calls before each
// test (`clearMocks`, on by default since 5.0), and `+server.ts` calls
// `withSentry` once, as it loads.
const optionsFor = withSentry.mock.calls[0][0] as (env: { SENTRY_DSN: string }) => CloudflareOptions

/** The options `+server.ts` hands `withSentry`, for the given Worker env. */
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

/**
 * Registering the routes after `vike(app)` is what the adapter requires, so what matters is that
 * they still answer ahead of the page handler.
 */
describe('which handler answers', () => {
  const app = () => vike.app as Hono

  it('answers a server route from that route', async () => {
    const res = await app().request('/robots.txt')

    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('text/plain; charset=utf-8')
    expect(await res.text()).not.toBe(PAGE)
  })

  it('falls through to the page handler for a path no route owns', async () => {
    const res = await app().request('/__no_route_owns_this__')

    expect(await res.text()).toBe(PAGE)
  })
})

/**
 * The live-preview headers are written after `next()`, over a response the page handler produced
 * through `app.notFound()` — the one path whose mechanism the move to `+server.ts` changed.
 */
describe('a live-preview response', () => {
  it('is kept out of every cache and index', async () => {
    const res = await (vike.app as Hono).request('/__a_page__?live-preview=tok123')

    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(res.headers.get('x-robots-tag')).toBe('noindex')
    expect(res.headers.get('referrer-policy')).toBe('no-referrer')
  })

  it('leaves a request without the parameter untouched', async () => {
    const res = await (vike.app as Hono).request('/__a_page__')

    expect(res.headers.get('cache-control')).toBeNull()
    expect(res.headers.get('x-robots-tag')).toBeNull()
  })
})
