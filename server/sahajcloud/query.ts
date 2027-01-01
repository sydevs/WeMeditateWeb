/**
 * SahajCloud query functions for the PayloadCMS REST API, each taking its apiKey and baseURL from
 * the request context rather than from its caller.
 *
 * No cache here. A subrequest to `cloud.sydevelopers.com` is a read through that zone's
 * Cloudflare cache, which SahajCloud purges by `Cache-Tag` on every write — the only cache these
 * reads have, and the only one an editor's save can reach (#98).
 *
 * Errors propagate so error-utils.ts can classify and retry them, by HTTP status where the error
 * carries one and by message pattern where it does not. A single-item query answers `null` for an
 * empty result, `getDocumentById` reading a 404 as one of those.
 */

import { withRetry, type RetryConfig } from '@/server/error-utils'
import type { Locale } from '@/types/sahajcloud'

export interface LocalizedQueryOptions {
  locale: Locale
}

/**
 * A preview read skips the retry on purpose. An editor watching their own
 * edit needs the error now, not after about 7s of backoff. Every other
 * option is `withRetry`'s own.
 */
export function withRetryUnlessPreview<T>(
  fetchFn: () => Promise<T>,
  { preview, ...retry }: { preview?: boolean } & RetryConfig = {},
): Promise<T> {
  return preview === true ? fetchFn() : withRetry(fetchFn, retry)
}
