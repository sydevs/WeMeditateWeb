import vike from '@vikejs/hono'
import { withSentry, type Event } from '@sentry/cloudflare'
import { Hono } from 'hono'
import { contextStorage } from 'hono/context-storage'
import type { Server } from 'vike/types'
import type { SahajCloudEnv } from '@/server/sahajcloud'
import { registerRoutes } from '@/server/routes'
import { LIVE_PREVIEW_PARAM } from '@/lib/live-preview/protocol'
import { stripLivePreviewToken } from '@/lib/live-preview/token-url'
import { sentryDataCollection } from '@/lib/sentry/data-collection'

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

// ⚠ `withSentry` instruments the handler's own `fetch` in place, so the object handed to it
// must already carry one — and vike keeps a `fetch` this export already has, filling in its
// own only where there is none. Every server-side `Sentry.capture*` rides on that.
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
  createServer(),
)

function createServer(): Server {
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

  // ⚠ **Before the routes, which the adapter requires.** `vike()` throws on a concrete route
  // registered ahead of it; an `ALL` wildcard `use` above is exempt. It mounts the page
  // handler on `app.notFound()`, so the routes below still win without being registered first.

  // shortcut: every server/routes/ path now runs Vike's two `ALL` middlewares first, its
  // deferred global-context init among them; revisit if route latency shows the cost
  vike(app)

  registerRoutes(app)

  return { fetch: app.fetch }
}
