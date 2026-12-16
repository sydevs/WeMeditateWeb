/**
 * Per-request memoisation for anything a vike hook asks for.
 *
 * Vike wraps `pageContext` in a fresh public proxy for every hook call — one
 * request's `data()` and `+onBeforeRender` receive two different objects over
 * one target — so a memo keyed on the argument is written by the first and
 * missed by the second (#108).
 *
 * `perRequest` owns the `WeakMap` dance so no memo keys on the argument by
 * accident. Reach for it, not a bare `WeakMap`, for a new per-request read.
 */

import type { PageContextServer } from 'vike/types'

/**
 * ⚠ `_originalObject` is a vike internal. `dangerouslyUseInternals` is the access vike documents
 * and types for one (https://vike.dev/warning/internals), and a bare read stays quiet only while
 * whoever built the proxy passes `skipOnInternalProp`. The fallback keeps a plain object
 * memoising.
 *
 * Not a plain `pageContext` property, which would need declaring in `types/vike.d.ts` and which
 * vike merges onto one flat namespace with no collision guard, so a clash overwrites the memo
 * silently. Nor a module-local symbol: `forkPageContext` copies every own descriptor, symbols
 * included, so the memo would survive the fork an abort renders the error page with.
 */
export function memoKey(pageContext: PageContextServer): object {
  // Keying on the object is what makes the error page and the preview token re-verification fail
  // closed.
  return pageContext.dangerouslyUseInternals?._originalObject ?? pageContext
}

/** Runs `load` once per request, however many hooks ask for it. */
export function perRequest<T>(
  cache: WeakMap<object, Promise<T>>,
  pageContext: PageContextServer,
  load: () => Promise<T>,
): Promise<T> {
  const key = memoKey(pageContext)
  const existing = cache.get(key)

  if (existing) return existing

  const loading = load()

  cache.set(key, loading)

  return loading
}
