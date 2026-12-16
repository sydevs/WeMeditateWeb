/**
 * LayoutRoot is the global passthrough: global CSS and the Sentry boundary, no chrome. Embed
 * routes rely on it rendering children verbatim, so Sentry and ErrorFallback are mocked and the
 * passthrough is what is exercised.
 *
 * The assertion stays a byte-for-byte equality rather than a relaxed `toContain`: "renders no
 * chrome" is the property this file holds, and `toContain` would let a future addition through
 * unnoticed. Since #70 that markup carries one empty `sr-only` region, the route announcer.
 */
import { describe, it, expect, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

import { ROUTE_ANNOUNCER_ID } from '@/lib/a11y/route-announcer'

vi.mock('@sentry/react', () => ({
  ErrorBoundary: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('@/components/molecules', () => ({ ErrorFallback: () => null }))

const { default: LayoutRoot } = await import('./LayoutRoot')

const ANNOUNCER =
  `<div aria-atomic="true" aria-live="polite" class="sr-only" ` +
  `id="${ROUTE_ANNOUNCER_ID}" role="status"></div>`

describe('LayoutRoot', () => {
  it('renders children verbatim, plus the route announcer and nothing else', () => {
    const html = renderToStaticMarkup(<LayoutRoot>bare embed content</LayoutRoot>)

    expect(html).toBe(`bare embed content${ANNOUNCER}`)
  })

  it('renders the announcer EMPTY', () => {
    const html = renderToStaticMarkup(<LayoutRoot>x</LayoutRoot>)

    // It must ship with no text. A live region announces only content
    // inserted after the screen reader began observing it. Seeding it with
    // the first page's title would say nothing, and would leave a stale
    // string in the DOM for any reader that walks it.
    expect(html).toContain(`id="${ROUTE_ANNOUNCER_ID}" role="status"></div>`)
  })
})
