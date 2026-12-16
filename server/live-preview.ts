/**
 * Live preview: reading and verifying the credential on a preview URL. Any route renders drafts
 * with a valid token — `/<any path>?live-preview=<token>[&scope=<slug>]` — because SahajCloud
 * points its panel at the real page rather than at a second renderer kept approximately equal.
 *
 * SahajCloud signs a short-lived Ed25519 token and this site verifies it with a **public** key,
 * committed rather than secret, because the credential rides in a URL where in-page third-party
 * JavaScript reads `location.href`; `Referrer-Policy` governs what the browser sends, not what a
 * script reads. The browser's half is `lib/live-preview/`, meeting this at `protocol.ts`, which
 * must never import from here: this file reads the token.
 */

import { jwtVerify } from 'jose'
import type { PageContextServer } from 'vike/types'

import { perRequest } from './request-memo'
import {
  LIVE_PREVIEW_INACTIVE,
  LIVE_PREVIEW_PARAM,
  LIVE_PREVIEW_SCOPE_PARAM,
  readLivePreviewScope,
  type LivePreviewScope,
  type LivePreviewState,
} from '@/lib/live-preview/protocol'

/**
 * ⚠ **A leaked token grants nothing on its own.** SahajCloud's `createAccessConfig` runs
 * `hasPermission` first and lifts its published-only clause only for a request already
 * authenticated as a `clients` user, so what would be worth something is a leaked token plus an
 * API key. That bounds it to a 45–90 minute token (`lib/live-preview/token-url.ts` scrubs it).
 */

/**
 * The verdict plus the credential, for server-side fetchers.
 *
 * Returned only by {@link loadLivePreview}, which is server-only by virtue of
 * living under `server/` and being called from `data()` and `+onBeforeRender`.
 * `toClientState` is the one way this becomes something `passToClient` carries.
 */
export interface LivePreviewSession extends LivePreviewState {
  /** The verified token, to forward to SahajCloud. Never leaves the server. */
  token: string | null
}

export const LIVE_PREVIEW_OFF: LivePreviewSession = { ...LIVE_PREVIEW_INACTIVE, token: null }

/** Strips the credential, leaving what the browser may see. */
export function toClientState(session: LivePreviewSession): LivePreviewState {
  return { active: session.active, scope: session.scope }
}

/**
 * The `preview` / `previewToken` pair for one SahajCloud read. The condition has a meaning the
 * spelling does not show: **a read asks for drafts only when the panel is editing the thing being
 * read.** A page preview must not hand drafts to the translations read, and a translations preview
 * must leave the page published — otherwise a translator sees their strings on an unsaved draft.
 *
 * The token goes only where `preview` is true. `createPayloadClient`
 * (`server/sahajcloud/payload-client.ts`) already drops it otherwise, so a reader need not check.
 *
 * @param scope - what this read is fetching. The default, `null`, is the
 *   route's own primary document.
 */
export function previewArgs(
  session: LivePreviewSession,
  scope: LivePreviewScope | null = null,
): { preview: boolean; previewToken: string | undefined } {
  const preview = session.active && session.scope === scope

  return { preview, previewToken: preview ? (session.token ?? undefined) : undefined }
}

/**
 * Verifies a token minted by SahajCloud.
 *
 * The token is a standard EdDSA compact JWS carrying only `exp`. `jose` does
 * the parsing, the signature and the expiry; pinning `algorithms` is what
 * stops a token that nominates its own weaker algorithm.
 *
 * `server/live-preview.test.ts` mints with the same construction SahajCloud uses,
 * so a format drift breaks a test here rather than live preview in production.
 *
 * Returns false for every failure and never reports which — a caller learning
 * WHY its token was refused learns how to forge a better one.
 */
export async function verifyLivePreviewToken(
  token: string,
  verifyKeyBase64: string | undefined,
  nowSeconds?: number,
): Promise<boolean> {
  if (!verifyKeyBase64) return false

  try {
    const key = await crypto.subtle.importKey(
      'raw',
      Buffer.from(verifyKeyBase64.replace(/\s/g, ''), 'base64') as unknown as BufferSource,
      'Ed25519',
      false,
      ['verify'],
    )

    await jwtVerify(token, key, {
      algorithms: ['EdDSA'],
      // `jose` reads the clock itself; the parameter exists so a spec can pin
      // a moment rather than racing a real one.
      ...(nowSeconds === undefined ? {} : { currentDate: new Date(nowSeconds * 1000) }),
    })

    return true
  } catch {
    return false
  }
}

/**
 * The live-preview verdict for this request, computed once. Verification is cheap, but several
 * `data()` functions plus `onBeforeRender` all ask and they must agree: a second call that
 * disagreed would render a draft body inside published chrome, or the reverse.
 */

// ⚠ **Not `+onBeforeRoute`**, where `locale` is derived: that hook is synchronous and runs on the
// client, and this check is async. Hence a memo both hooks can call.
const cache = new WeakMap<object, Promise<LivePreviewSession>>()

/**
 * Never throws: a preview that cannot be verified is simply not a preview, so the page renders
 * published content as it would for anyone else.
 *
 * ⚠ **Verification is the whole gate.** A forged or expired `?live-preview=` opens no session, so
 * it renders the published page with a `200` indistinguishable from an ordinary request.
 */
export function loadLivePreview(pageContext: PageContextServer): Promise<LivePreviewSession> {
  return perRequest(cache, pageContext, async () => {
    try {
      const search = pageContext.urlParsed?.search as Record<string, string | undefined> | undefined
      const token = search?.[LIVE_PREVIEW_PARAM]

      if (!token) return LIVE_PREVIEW_OFF

      const verified = await verifyLivePreviewToken(
        token,
        import.meta.env.PUBLIC__LIVE_PREVIEW_VERIFY_KEY,
      )

      if (!verified) return LIVE_PREVIEW_OFF

      return {
        active: true,
        scope: readLivePreviewScope(search?.[LIVE_PREVIEW_SCOPE_PARAM]),
        token,
      }
    } catch {
      return LIVE_PREVIEW_OFF
    }
  })
}
