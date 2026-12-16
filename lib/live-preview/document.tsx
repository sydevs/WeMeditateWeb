/**
 * Unsaved edits, streamed from the SahajCloud admin over `postMessage`. The transport is Payload's:
 * `useLivePreview` owns the listener, the type tag, the origin check, the `ready()` handshake, the
 * panel-versus-popup choice and the teardown, so a change there is followed for free.
 *
 * It takes no `collection` and no `id`, so it merges any message carrying either slug. Three
 * mechanisms already leave exactly one subscriber, for the document the URL names:
 * `useDocumentPreviewActive()` below is true only for an unscoped session, the three call sites
 * are on routes that cannot both render, and `useLivePreviewLinkGuard` (`./navigation.ts`) inerts
 * every anchor but `#hash`, so `initialData` is fixed for the session.
 */

import type { CollectionPopulationRequestHandler } from '@payloadcms/live-preview'
import { useLivePreview } from '@payloadcms/live-preview-react'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'

import { LIVE_PREVIEW_POPULATE_PATH, LIVE_PREVIEW_TOKEN_HEADER } from './protocol'
import { sahajCloudOrigin, useDocumentPreviewActive } from './session'
import { livePreviewToken } from './token-url'

/**
 * Why {@link createPopulateRequestHandler} has to exist: `mergeData`'s default handler POSTs with
 * `credentials: 'include'` while SahajCloud answers a wildcard `Access-Control-Allow-Origin` with
 * no `Allow-Credentials`, which browsers refuse. The override sends it same-origin, so the round
 * trip happens on the server, where the API key is, and an unsaved relationship populates at all.
 */

/**
 * The collection, or `globals/<slug>`, that an endpoint string names.
 *
 * `mergeData` builds `endpoint` as `<the message's collectionSlug>/<our
 * initialData.id>`, or `globals/<the message's globalSlug>`. So the first
 * segment is the only part of it the message chose.
 */
function endpointSlug(endpoint: string): string | null {
  const [first, second] = endpoint.split('/')

  if (first === 'globals') return second ? `globals/${second}` : null

  return first || null
}

/**
 * The populate round trip, as `mergeData` calls it. Three things the SDK leaves to a handler: the
 * **document filter**, because `endpoint` is the only identifying value given and a message about
 * another collection is refused here and nowhere else; **error handling**, because `mergeData` has
 * no try/catch and no status check, so a non-2xx JSON error body is returned as if it were the
 * document and `{errors:[…]}` renders as a page; and **the credential**, which the proxy
 * re-verifies, so a stale one costs a 403 rather than a leak.
 *
 * The answer is re-serialised rather than passed through, because `mergeData` calls `.json()` on
 * it outside any try/catch of ours: a malformed body has to fail here, where it can fall back.
 */
export function createPopulateRequestHandler<T extends { id?: unknown }>(options: {
  /** The collection this page shows. A message about another is refused. */
  slug: string
  /** The session's token, read at call time. `null` off-preview. */
  token: () => string | null
  /** The document on screen, returned unchanged whenever the populate fails. */
  lastGood: () => T
}): CollectionPopulationRequestHandler {
  const { slug, token, lastGood } = options

  return async ({ data, endpoint }) => {
    const previous = lastGood()
    const keepCurrent = () => new Response(JSON.stringify(previous))
    const credential = token()

    if (endpointSlug(endpoint) !== slug) return keepCurrent()

    // Belt and braces for the same-collection case, which the endpoint cannot
    // show: two documents of one collection are still two documents, and
    // `mergeData` composes the endpoint from OUR id whatever the message says.
    const incoming = (data as { data?: { id?: unknown } }).data

    if (incoming?.id && previous?.id && String(incoming.id) !== String(previous.id)) {
      return keepCurrent()
    }

    if (!credential) return keepCurrent()

    try {
      const response = await fetch(
        `${LIVE_PREVIEW_POPULATE_PATH}?endpoint=${encodeURIComponent(endpoint)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            [LIVE_PREVIEW_TOKEN_HEADER]: credential,
          },
          body: JSON.stringify(data),
        },
      )

      if (!response.ok) return keepCurrent()

      const populated: unknown = await response.json()

      if (!populated || typeof populated !== 'object' || Array.isArray(populated)) {
        return keepCurrent()
      }

      return new Response(JSON.stringify(populated))
    } catch {
      return keepCurrent()
    }
  }
}

/**
 * What a previewable document has to be, which is barely anything.
 *
 * `any` rather than `unknown`, following the SDK's own constraint: a generated
 * PayloadCMS interface has no index signature, so it does not satisfy
 * `Record<string, unknown>` and `Page` could not be passed at all.
 */
type PreviewDocument = Record<string, any>

interface DocumentProps<T> {
  /** Rendered with the live document, or with `initialData` off-preview. */
  children: (document: T) => ReactNode
  /**
   * The document the server rendered. ⚠ **The collection's own shape, never a view model derived
   * from it:** `mergeData` applies the message's unsaved fields to whatever it is given, so a
   * derived shape takes raw fields on top of itself. Derive inside `children`, where it re-runs
   * per message.
   */
  initialData: T
  /** Which collection this page is showing. */
  slug: string
}

/**
 * Renders `children` with the document, live while the panel is editing it.
 *
 * ⚠ **The subscriber mounts only for an unscoped session with a known SahajCloud
 * origin.** Both halves fail CLOSED, and neither is a detail of this file:
 * mounting it unconditionally would attach a listener and fire the `ready()`
 * handshake on every ordinary page view, and an unset `PUBLIC__SAHAJCLOUD_URL`
 * would leave `isLivePreviewEvent` comparing `event.origin` against
 * `undefined` while `ready()` posted to it. A React hook cannot be
 * conditional, so the condition is a component boundary instead.
 */
export function LivePreviewDocument<T extends PreviewDocument>({
  children,
  initialData,
  slug,
}: DocumentProps<T>): ReactNode {
  const previewingThisDocument = useDocumentPreviewActive()
  const serverURL = sahajCloudOrigin()

  if (!previewingThisDocument || !serverURL) return children(initialData)

  return (
    <SubscribedDocument initialData={initialData} serverURL={serverURL} slug={slug}>
      {children}
    </SubscribedDocument>
  )
}

/** The half that subscribes. Mounted only under an open session. */
function SubscribedDocument<T extends PreviewDocument>({
  children,
  initialData,
  serverURL,
  slug,
}: DocumentProps<T> & { serverURL: string }): ReactNode {
  // The document on screen, for a failed populate to fall back to. A ref
  // rather than state: it is read inside the handler, never rendered.
  const lastGoodRef = useRef(initialData)

  // Memoised because the hook re-subscribes on every change of it, and a
  // re-subscribe resets the SDK's accumulated document.
  const requestHandler = useMemo(
    () =>
      createPopulateRequestHandler<T>({
        slug,
        token: livePreviewToken,
        lastGood: () => lastGoodRef.current,
      }),
    [slug],
  )

  // No `depth`: the server decides it, from the same read shape that rendered
  // this page (`documentReadArgs` in `server/sahajcloud/documents.ts`).
  const { data } = useLivePreview<T>({ initialData, requestHandler, serverURL })

  useEffect(() => {
    lastGoodRef.current = data
  }, [data])

  return children(data)
}
