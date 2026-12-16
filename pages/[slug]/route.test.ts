/**
 * What the page route claims, through the route file Vike loads.
 *
 * `matchPageRoute`'s own rules — the ceilings, the terminal-segment key, the
 * precedence value — are pinned in `lib/urls/document-routes.test.ts`. This
 * file pins the wiring and the contract `pages/AGENTS.md` states: the page
 * route takes any depth, and it is the last route in the app to be offered a
 * URL.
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
  it.each([
    ['one segment', '/about', 'about'],
    ['two segments', '/subtle-system/kundalini', 'kundalini'],
    ['three segments', '/subtle-system/chakras/mooladhara', 'mooladhara'],
  ])('serves a page %s deep, keyed on its terminal slug', (_label, pathname, slug) => {
    expect(match(pathname)).toMatchObject({ routeParams: { slug } })
  })

  // A section slugged `qi` or `om` is an ordinary parent. The guard this
  // replaced refused any two-letter first segment, which left every child of
  // one unreachable once paths nested.
  it('serves a child of a two-letter parent', () => {
    expect(match('/qi/flow')).toMatchObject({ routeParams: { slug: 'flow' } })
  })

  // ⚠ The one-segment contract this file used to pin is gone, and with it the
  // `RESERVED_SEGMENTS` exclusion that kept `/map` out one word at a time.
  // What replaces both is a declared precedence: this route matches `/map` and
  // `/meditations/105` as readily as any page path, and loses them to the
  // route functions that own them. Delete the precedence and the loser renders
  // the winner's "page not found" with a 200, silently (#62).
  it.each(['/map', '/map/nl/amsterdam', '/meditations/105', '/lectures/45/embed'])(
    'claims %s and declares itself the loser',
    (pathname) => {
      const claim = match(pathname)

      expect(claim).not.toBe(false)
      expect(claim).toMatchObject({ precedence: expect.any(Number) })
      expect((claim as { precedence: number }).precedence).toBeLessThan(0)
    },
  )

  it('does not match the homepage', () => {
    expect(match('/')).toBe(false)
  })
})
