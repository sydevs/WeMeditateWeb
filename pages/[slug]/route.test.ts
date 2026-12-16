/**
 * That the route file Vike loads delegates to `matchPageRoute`, whose own rules
 * — the ceiling, the terminal-segment key, the precedence value — are pinned in
 * `lib/urls/document-routes.test.ts`, and the resolution against the app's
 * other route files in `pages/onBeforeRoute.test.ts`.
 *
 * Named without the `+` its subject carries. Vike loads every `+`-prefixed
 * file under `pages/` as a config file, and rejects one that exports no
 * `route` and no `default`. That failure shows up in the build, not the
 * test run. This test still lives next to its subject.
 */
import { describe, it, expect } from 'vitest'
import route from './+route'

/** Vike calls the matcher with the (locale-normalized) pathname. */
const match = (urlPathname: string) => route({ urlPathname })

describe('the page route', () => {
  it('passes the pathname through, keyed on the terminal slug', () => {
    expect(match('/subtle-system/kundalini')).toMatchObject({
      routeParams: { slug: 'kundalini' },
      precedence: -1,
    })
  })

  it('does not match the homepage', () => {
    expect(match('/')).toBe(false)
  })
})
