/**
 * The one read path for SahajCloud endpoints the Payload SDK cannot express. A custom root
 * endpoint belongs to no collection, so each read hand-rolled the same preamble and the copies
 * drifted: one lost its request log, and a status-less throw cost a Cloudflare-origin 5xx its
 * retry (#127). Every read resolves its base URL, signs, logs, answers a non-OK response and
 * checks the body against the schema it was given here, and a caller keeps only its own retry
 * wrapper and degrade value.
 *
 * It sits outside `payload-client.ts` because `index.test.ts` and `atlas.test.ts` replace that
 * module wholesale, so anything exported from it is `undefined` in both suites.
 */

import { z } from 'zod'
import { SchemaMismatchError } from '@/lib/errors/error-type'
import { warnOnce } from '@/server/error-utils'
import { getSahajCloudContext } from './context'

/**
 * A non-OK SahajCloud response, as an error carrying its status.
 *
 * The status rides on the error because `detectErrorType` reads it
 * structurally and otherwise falls back to matching `50[0-9]` in the message.
 * A plain `Error` therefore classifies a Cloudflare-origin 520, 522 or 524 as
 * UNKNOWN, and `withRetry` refuses it — exactly the shape a Railway restart
 * behind the edge produces.
 */
export class SahajCloudResponseError extends Error {
  public readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'SahajCloudResponseError'
    this.status = status
  }
}

/** The `Authorization` header every SahajCloud call carries, SDK and custom endpoint alike. */
export function sahajCloudAuthHeaders(apiKey: string): Record<string, string> {
  return { Authorization: `clients API-Key ${apiKey}` }
}

/**
 * A read is bounded tight: a visitor is waiting on the render it feeds.
 * Unbounded, a hung read waited out Cloudflare's ~100 s 524 — three times
 * over, since `withRetry` retries a 5xx.
 */
const READ_TIMEOUT_MS = 15_000

/**
 * A write gets longer, because cutting one is not a safe failure: an abandoned submission answers
 * 502 while the upstream row may already be written, so the visitor resubmits and the duplicate is
 * ours. Bounded all the same, but far enough out that only a genuinely stuck origin reaches it.
 */
const WRITE_TIMEOUT_MS = 30_000

/**
 * A custom fetch wrapper that logs every SahajCloud request and error body. The SDK throws a
 * `PayloadSDKError` carrying the status and the first error message only, so this writes the full
 * response body to the log first — a 400 then says which field it objected to — and emits the
 * `[PayloadCMS] <method> <url> → <status>` line the debugging workflow in AGENTS.md reads.
 *
 * ⚠ Every call is bounded, a read tighter than a write. The timeout classifies as UNKNOWN, so it
 * is never retried.
 *
 * @param quietStatuses - Statuses to log without their body. Only a caller
 *   that answers a status itself can say it carries nothing worth dumping.
 */
export async function fetchWithErrorDetails(
  input: RequestInfo | URL,
  init?: RequestInit,
  quietStatuses: readonly number[] = [],
): Promise<Response> {
  const method = init?.method?.toUpperCase() ?? 'GET'
  const isRead = method === 'GET' || method === 'HEAD'
  const response = await fetch(input, {
    ...init,
    signal: init?.signal ?? AbortSignal.timeout(isRead ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS),
  })

  // Log every API request, for debugging.
  // eslint-disable-next-line no-console -- the request log AGENTS.md's debugging section reads
  console.log(`[PayloadCMS] ${init?.method || 'GET'} ${input} → ${response.status}`)

  // If not OK, log the actual error details before the SDK swallows them.
  if (!response.ok && !quietStatuses.includes(response.status)) {
    const clonedResponse = response.clone()

    try {
      const errorBody = await clonedResponse.json()

      console.error(`[PayloadCMS] Error response:`, {
        status: response.status,
        statusText: response.statusText,
        url: input.toString(),
        body: errorBody,
      })
    } catch {
      console.error(`[PayloadCMS] Error response (non-JSON):`, {
        status: response.status,
        statusText: response.statusText,
        url: input.toString(),
      })
    }
  }

  return response
}

/**
 * Sends the request. Takes a path, not a URL: resolving the base URL here is
 * what removes `getSahajCloudContext()` from every call site.
 */
async function requestSahajCloud(
  path: string,
  quietStatuses: readonly number[],
  apiKey?: string,
): Promise<Response> {
  // The path is concatenated, not resolved, so an `@` or `//` prefix moves the
  // authority — and the API key goes with it.
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new Error(`sahajCloudFetch needs a site-relative path, got: ${path}`)
  }

  const context = getSahajCloudContext()

  // `||`, not `??`: an unset `PUBLIC__` value compiles to the empty string, which signs nothing.
  return fetchWithErrorDetails(
    `${context.baseURL}${path}`,
    { headers: sahajCloudAuthHeaders(apiKey || context.apiKey) },
    quietStatuses,
  )
}

function throwIfNotOk(response: Response, label: string): void {
  if (!response.ok) {
    throw new SahajCloudResponseError(`${label} failed: ${response.status}`, response.status)
  }
}

/**
 * The answer, checked against the schema the read was given.
 *
 * ⚠ The failure is a {@link SchemaMismatchError}, which `detectErrorType` classifies CLIENT, so
 * `withRetry` refuses it: a second request fetches the same bytes. The caller's `degrade` turns it
 * into the fallback that read already has.
 */
function checked<S extends z.ZodType>(schema: S, body: unknown, label: string): z.output<S> {
  const parsed = schema.safeParse(body)

  if (!parsed.success) {
    throw new SchemaMismatchError(
      label,
      parsed.error.issues.map((issue) => issue.path.join('.') || '(root)'),
    )
  }

  return parsed.data
}

/** What every reader takes beyond the read itself. */
interface SignedRead {
  /**
   * Which service to ask as, where that is not this site. Only the atlas reads send one, which
   * `tests/guards/atlas-key-scope.test.ts` holds; `AGENTS.md` beside this file owns why.
   */
  apiKey?: string
}

/**
 * Reads a SahajCloud endpoint the SDK cannot express, and returns its checked body.
 *
 * Every non-OK response throws, so a caller never branches on a status. Wrap
 * the call in the read's retry policy and catch there.
 *
 * @param path - Path and query from the leading slash, e.g. `/api/atlas/seo?route=…`
 * @param label - What failed, e.g. `getAtlasSeo(/gb/london)`
 * @param schema - What the answer must be. No call site may skip it.
 */
export async function sahajCloudFetch<S extends z.ZodType>(
  path: string,
  label: string,
  schema: S,
  { apiKey }: SignedRead = {},
): Promise<z.output<S>> {
  const response = await requestSahajCloud(path, [], apiKey)

  throwIfNotOk(response, label)

  return checked(schema, await response.json(), label)
}

/**
 * The same read, where a 404 is an answer rather than a fault: an unknown id,
 * a stale inbound link, no songs route.
 *
 * It resolves to `null` instead of throwing, so it never spends the retry
 * ladder and never reaches Sentry as an exception. Its body is logged without
 * a dump for the same reason — it carries none of the field-level detail the
 * dump exists for, and the request line still records it.
 */
export async function sahajCloudFetchOptional<S extends z.ZodType>(
  path: string,
  label: string,
  schema: S,
  { apiKey }: SignedRead = {},
): Promise<z.output<S> | null> {
  const response = await requestSahajCloud(path, [404], apiKey)

  if (response.status === 404) {
    return null
  }

  throwIfNotOk(response, label)

  return checked(schema, await response.json(), label)
}

/** How a list endpoint answers, and what to do with the cases a row schema cannot. */
interface ListRead extends SignedRead {
  /** The body property holding the rows. */
  rows?: string
  /**
   * Whether a 404 is an answer of no rows — an unknown anchor id, or no route for this
   * document — rather than a fault. Off by default, as in {@link sahajCloudFetch}.
   */
  emptyOn404?: boolean
}

/**
 * A list body, as far as finding the rows goes. Built once: a schema is a parser, and rebuilding
 * this one per read would build a parser per page view.
 */
const LIST_BODY = z.record(z.string(), z.unknown())

/**
 * Reads a list endpoint, keeping the rows that match `row`.
 *
 * A row that does not is left out and reported once per endpoint, so one bad row costs that row
 * and the rest still render. **A body carrying no array at all is a failure, not an empty list**:
 * every caller degrades an empty answer to "nothing here", and an answer whose shape drifted must
 * not read that way (#123).
 */
export async function sahajCloudFetchList<Row>(
  path: string,
  label: string,
  row: z.ZodType<Row>,
  { rows = 'docs', emptyOn404 = false, apiKey }: ListRead = {},
): Promise<Row[]> {
  const signed = { apiKey }
  const body = emptyOn404
    ? await sahajCloudFetchOptional(path, label, LIST_BODY, signed)
    : await sahajCloudFetch(path, label, LIST_BODY, signed)

  if (!body) {
    return []
  }
  const found = body[rows]

  if (!Array.isArray(found)) {
    throw new SchemaMismatchError(label, [rows])
  }
  const kept: Row[] = []

  for (const entry of found) {
    const parsed = row.safeParse(entry)

    if (parsed.success) kept.push(parsed.data)
  }

  if (kept.length < found.length) {
    // The endpoint, never the label: that names the document, and `warnOnce` takes a signature
    // from a small set (server/error-utils.ts).
    warnOnce(endpointOf(path), 'A SahajCloud list answer carried rows this site cannot render', {
      source: 'sahajCloudFetchList',
      extra: { label, path, returned: found.length, dropped: found.length - kept.length },
    })
  }

  return kept
}

/** A path with its query and its document ids removed, so one endpoint is one signature. */
function endpointOf(path: string): string {
  return path.replace(/\?.*$/, '').replace(/\/\d+(?=\/|$)/g, '/:id')
}
