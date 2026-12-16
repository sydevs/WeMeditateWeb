/**
 * Live preview: keeping the token out of `location.href`. The token rides in the query string
 * because an iframe navigation cannot carry a header, which puts it where in-page third-party
 * JavaScript reads it: Fathom posts it with every pageview, and Sentry replay records request
 * URLs. ⚠ Not the address bar — a preview is an iframe, so this URL is never displayed, and
 * `replaceState` is only the way to change it without navigating.
 *
 * **Two readers, two mechanisms.** `sentryBrowserConfig` calls the scrub as its own first
 * statement, so Sentry can only initialise against a clean URL. Fathom's `<script defer>` in
 * `pages/+Head.tsx` wins the race, so that file omits the tag under a preview instead.
 */

import { LIVE_PREVIEW_PARAM } from './protocol'

/** The token this page was opened with. Module state, never `pageContext`. */
let sessionToken: string | null = null

/** Removes the token from a URL string, leaving everything else untouched. */
export function stripLivePreviewToken(url: string): string {
  try {
    const parsed = new URL(url)

    if (!parsed.searchParams.has(LIVE_PREVIEW_PARAM)) return url

    parsed.searchParams.delete(LIVE_PREVIEW_PARAM)

    return parsed.toString()
  } catch {
    // Not a parseable URL. Returning it unchanged is right: a caller passes
    // values that are sometimes a bare path or a label, and mangling those
    // would lose information without protecting anything.
    return url
  }
}

/**
 * Rewrites `location.href` in place so the token is not in it. Idempotent, which is what it is
 * for: the client entry calls it, and `sentryBrowserConfig` calls it again rather than trust a
 * call order in another module.
 *
 * `replaceState`, not `pushState`: the token should not become a history entry. Only the token is
 * removed — the scope parameter is not a credential, and dropping the hash would silently break
 * an in-page anchor an editor was looking at.
 */
export function scrubTokenFromLocation(): void {
  if (typeof window === 'undefined') return

  const scrubbed = stripLivePreviewToken(window.location.href)

  if (scrubbed === window.location.href) return

  // Caught on the way past, because after the next line there is nowhere left
  // to read it from. See `livePreviewToken` below.
  sessionToken = new URL(window.location.href).searchParams.get(LIVE_PREVIEW_PARAM)

  window.history.replaceState(window.history.state, '', scrubbed)
}

/**
 * The token this preview session was opened with, held in memory only.
 *
 * `null` on the server, and on every page opened without one — which is every
 * ordinary page view.
 *
 * ⚠ **A caller must not treat this as proof of anything.** It is whatever was
 * in the URL, and the URL is the visitor's. The populate proxy
 * (`server/routes/api/live-preview/populate/route.ts`) re-verifies the signature
 * before it spends the server's API key, so a browser holding a forged or
 * expired value gets a 403, not draft content.
 */
export function livePreviewToken(): string | null {
  return sessionToken
}
