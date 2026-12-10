/**
 * Smoke specs for the class map route (`/map`), against the deployed
 * Cloudflare preview.
 *
 * The atlas itself is a client-side widget, out of reach of a fetch smoke.
 * This pins which URLs answer for it.
 */
import { describe, it, expect } from 'vitest'
import { fetchPage } from '@/tests/smoke/_helpers/preview'

describe('preview map', () => {
  it('answers at /map and not under a prefix that is not a locale', async () => {
    // The control: without it the 404s below would pass on a preview that
    // serves no map at all.
    expect((await fetchPage('/map')).status, '/map should render').toBe(200)

    // "zz" is no SahajCloud locale, so `+onBeforeRoute` leaves it on the path
    // and the map route must not take it: a 200 here is a second address of
    // the atlas.
    for (const path of ['/zz/map', '/zz/map/nl']) {
      expect((await fetchPage(path)).status, `${path} should 404`).toBe(404)
    }
  })

  it('301s the world list spelled out to the bare /map, keeping the query', async () => {
    // The widget folds `/world` to the bare page, and `/map` is the worldwide
    // view: this site never serves or links `/map/world`.
    const res = await fetchPage('/map/world?utm_source=smoke', { redirect: 'manual' })

    expect(res.status, '/map/world is a second address of /map').toBe(301)

    const target = new URL(res.location!)

    expect(target.pathname + target.search).toBe('/map?utm_source=smoke')
  })
})
