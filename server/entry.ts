import { apply, serve } from '@photonjs/hono'
import { withSentry, type Event } from '@sentry/cloudflare'
import { Hono } from 'hono'
import { contextStorage } from 'hono/context-storage'
import type { SahajCloudEnv } from './sahajcloud/context'
import { registerRoutes } from './routes'
import { LIVE_PREVIEW_PARAM } from '@/lib/live-preview/protocol'
import { stripLivePreviewToken } from '@/lib/live-preview/token-url'
import { sentryDataCollection } from '@/lib/sentry/data-collection'

const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000

/**
 * Header names whose value is a credential, matched as a lowercase substring so a header added
 * later is covered by its name. ⚠ A backstop: Sentry's own `SENSITIVE_KEY_SNIPPETS` covers all
 * four today, but it is SDK-internal and can narrow in a minor, and what rides on it is the
 * live-preview token and the Turnstile token (lib/live-preview/token-url.ts says what one costs).
 */
const CREDENTIAL_HEADER_SNIPPETS = ['secret', 'token', 'auth', 'key']

/**
 * Removes every credential this Worker's requests carry from an outgoing event.
 *
 * ⚠ Called from `beforeSend` **and** `beforeSendTransaction`: a transaction is not an error event,
 * and `tracesSampleRate` comes from the Worker env, so tracing can be switched on from the
 * Cloudflare dashboard with no change here.
 */
function scrubCredentials<E extends Event>(event: E): E {
  const request = event.request

  if (!request) return event

  // A live-preview request carries its token in the query string, which Sentry
  // records twice: in `url` and in `query_string`. The browser keeps the token
  // out of Sentry too (lib/live-preview/token-url.ts).
  request.url &&= stripLivePreviewToken(request.url)
  delete request.query_string

  // ⚠ A backstop. `httpBodies: []` (lib/sentry/data-collection.ts) is what keeps the inbound body
  // off the event; this holds if that option is ever widened, because on `POST /api/submissions`
  // the body is the visitor's name, email address and message, and nothing needs it to debug
  // these paths — the upstream error body is already in server/sahajcloud/fetch.ts's log.
  delete request.data

  const { headers } = request

  if (headers) {
    for (const name of Object.keys(headers)) {
      const lower = name.toLowerCase()

      if (CREDENTIAL_HEADER_SNIPPETS.some((snippet) => lower.includes(snippet))) {
        headers[name] = '[Filtered]'
      }
    }
  }

  return event
}

// `serve()` returns `{ fetch, server }` and photon's Cloudflare entry spreads it
// into the Worker export, so wrapping it here initialises Sentry for every
// request. Every server-side `Sentry.capture*` depends on it.
export default withSentry(
  (env: SahajCloudEnv['Bindings']) => ({
    dsn: env.SENTRY_DSN,
    environment: 'production-backend',
    dataCollection: sentryDataCollection,
    // ⚠ Sentry 11 streams spans by default, and a streamed span never reaches
    // `beforeSendTransaction`, so `scrubCredentials` would stop running on traced requests.

    // shortcut: the static lifecycle keeps beforeSendTransaction, which v12
    // removes; upgrade when scrubCredentials can scrub streamed span attributes
    traceLifecycle: 'static',
    beforeSend: scrubCredentials,
    beforeSendTransaction: scrubCredentials,
  }),
  startServer(),
)

function startServer() {
  const app = new Hono<SahajCloudEnv>()

  // Enable context storage for AsyncLocalStorage-based config access
  // This MUST be registered before other middleware
  app.use(contextStorage())

  // A live-preview response must never be stored or indexed, and without `Referrer-Policy` the
  // token would ride the `Referer` of every subresource the preview page requests.

  // ⚠ **Registered before the routes.** Hono runs handlers in registration order and a route
  // handler returns without calling `next()`, so middleware added after `registerRoutes` would
  // never run for those paths at all.

  // ⚠ **After `next()`, not before.** `registerRoutes`' JSON routes set their own
  // `Cache-Control: public, max-age=300` inside the handler, so a header written on the way in is
  // overwritten on the way out.
  app.use('*', async (c, next) => {
    await next()

    // Presence of the parameter, not its validity: this runs outside the Vike render and has no
    // verdict to read, and a bogus token earning `no-store` costs only a colder cache, where a
    // draft stored because the token was malformed does not.

    if (!c.req.query(LIVE_PREVIEW_PARAM)) return

    c.header('Cache-Control', 'no-store')
    c.header('X-Robots-Tag', 'noindex')
    c.header('Referrer-Policy', 'no-referrer')
  })

  // Every route under server/routes/, before Vike's page catch-all.
  registerRoutes(app)

  // Hono answers a HEAD by re-dispatching it as a GET, but hands the handlers the original
  // request, and vike-photon registers its page handler for GET alone — so every page fell through
  // to Hono's own 404 (#436). Registered after the routes, which answer a HEAD without this.
  //
  // shortcut: a HEAD renders the page; drop it when the hono adapter takes @universal-middleware/core ≥ 0.7
  app.use('*', (c, next) => {
    if (c.req.raw.method === 'HEAD') c.req.raw = new Request(c.req.raw, { method: 'GET' })

    return next()
  })

  apply(app, [])

  return serve(app, {
    port,
  })
}
