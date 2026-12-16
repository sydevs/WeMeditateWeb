import type { CloudflareOptions } from '@sentry/cloudflare'

import { LIVE_PREVIEW_PARAM } from '@/lib/live-preview/protocol'

/**
 * ⚠ Reached through `CloudflareOptions` because `DataCollection` is exported
 * from `@sentry/core`, which is not a dependency here. Both SDKs take the same
 * type, so checking against the Worker's options covers the browser init too.
 */
type SentryDataCollection = NonNullable<CloudflareOptions['dataCollection']>

const PII_KEY_SNIPPETS = ['forwarded', '-ip', 'remote-', 'via', '-user']

/**
 * ⚠ Our own credential, which no Sentry deny-list knows. `urlQueryParams` is the only filter
 * reaching a span's `url.full` and `url.query`: `scrubCredentials` (server/+server.ts) cleans
 * `event.request` and never `event.contexts.trace.data`. Tracing turns on from the Cloudflare
 * dashboard alone, so without this the first traced preview request carries its JWT into Sentry.
 */
const CREDENTIAL_QUERY_SNIPPETS = [LIVE_PREVIEW_PARAM]

/**
 * The v10 default for what the Sentry SDKs collect, spelled out for v11.
 *
 * ⚠ Sentry 11 replaced `sendDefaultPii` with `dataCollection`, and left unset it now collects user
 * info, cookies, bodies and query data, none of which v10 collected. Pass this to `Sentry.init` on
 * both the server and the browser.
 *
 * ⚠ `satisfies`, never a bare object literal: passed as a variable it is never checked against the
 * SDK's shape, so a key Sentry renames compiles clean and silently widens collection.
 */
export const sentryDataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: {
    request: { deny: PII_KEY_SNIPPETS },
    response: { deny: PII_KEY_SNIPPETS },
  },
  httpBodies: [],
  urlQueryParams: { deny: [...PII_KEY_SNIPPETS, ...CREDENTIAL_QUERY_SNIPPETS] },
  genAI: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  graphQL: { document: false, variables: false },
} satisfies SentryDataCollection
