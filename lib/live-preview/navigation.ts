/**
 * Live preview: making links inert while the panel is open. ⚠ **Preview is no longer a route**, so
 * this attaches on every page and decides from the session rather than from where it was mounted.
 *
 * An editor clicking a link inside the live-preview iframe leaves the document being edited and
 * breaks the session, and the token has been scrubbed out of `location.href` by then, so there is
 * no going back without reopening the panel. One capture-phase interceptor blocks anchor
 * navigation across the whole tree, rather than threading a "disabled" prop through every
 * component. A hook and not a component, because it is behaviour: `LayoutRoot` calls it directly,
 * the way `lib/a11y/route-announcer.ts` is called from `pages/+onPageTransitionEnd.ts`.
 */

import { useEffect } from 'react'

import { useLivePreviewState } from './session'

/**
 * Whether to block a click on an in-preview anchor.
 *
 * Same-page hash links (`#heading`) are table-of-contents jumps. Editors
 * use them to scroll within the document being edited, so this keeps
 * them working. Everything else (internal route, external, `mailto:`,
 * `tel:`, and more) navigates away, so this blocks it.
 *
 * Pass the anchor's href attribute (`getAttribute('href')`), not the
 * resolved `.href` DOM property. This keeps a bare `#heading` detectable,
 * instead of expanded to an absolute URL.
 */
export function shouldBlockPreviewLink(rawHref: string | null | undefined): boolean {
  // <a> without an href does not navigate. Nothing to block.
  if (!rawHref) return false
  // Same-page anchor (table-of-contents jump): leave it alone, so it scrolls.
  if (rawHref.startsWith('#')) return false

  // Internal route, external, mailto, tel, and more: inert in preview.
  return true
}

/**
 * Make every link inert while a live-preview session is open, so an editor can read and scroll
 * without the iframe navigating away from the document being edited.
 *
 * A capture-phase listener on `window`, which fires before Vike's client-router click handler — a
 * bubble-phase listener that does not check `defaultPrevented` — so a blocked anchor needs both
 * `preventDefault()` and `stopPropagation()`. `auxclick` too, because that is where browsers fire
 * middle-click. Only `<a>` is touched, so `<button>` and the media controls keep working.
 *
 * Any open session guards, scoped or not: a translations preview is still an iframe that must not
 * navigate away. Off-preview no listener is attached at all.
 */
export function useLivePreviewLinkGuard(): void {
  const { active } = useLivePreviewState()

  useEffect(() => {
    if (!active) return
    const blockAnchorNavigation = (event: MouseEvent) => {
      const target = event.target

      if (!(target instanceof Element)) return

      const anchor = target.closest('a')

      if (!anchor) return // not a link — let buttons / media controls work

      if (!shouldBlockPreviewLink(anchor.getAttribute('href'))) return // #hash: allow

      // Block native navigation, and stop the event before Vike's
      // document-level client-router handler can run its client-side
      // navigation.
      event.preventDefault()
      event.stopPropagation()
    }

    // Capture phase on `window` runs before any document-level handler.
    window.addEventListener('click', blockAnchorNavigation, true)
    // `auxclick` is where browsers fire middle-click "open in new tab".
    window.addEventListener('auxclick', blockAnchorNavigation, true)

    return () => {
      window.removeEventListener('click', blockAnchorNavigation, true)
      window.removeEventListener('auxclick', blockAnchorNavigation, true)
    }
  }, [active])
}
