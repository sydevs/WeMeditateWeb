/**
 * Smoke specs for the class map route (`/map`), against the deployed
 * Cloudflare preview.
 *
 * The atlas itself is a client-side widget, out of reach of a fetch smoke.
 * This pins which URLs answer for it.
 */
import { describe, it, expect } from 'vitest'
import { fetchPage } from '@/tests/smoke/_helpers/preview'
import { isCanonicalOrigin } from '@/lib/seo/canonical-origin'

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
    const res = await fetchPage('/map/world?utm_source=smoke', { redirect: 'manual' })

    expect(res.status, '/map/world is a second address of /map').toBe(301)
    expect(res.location, '/map/world redirect should set a Location header').toBeTruthy()

    const target = new URL(res.location!)

    expect(target.pathname + target.search).toBe('/map?utm_source=smoke')
  })

  it('answers in every language folder, the pages SahajCloud links each language to', async () => {
    // sydevs/SahajAtlasWeb#667: a language with no page on the owning site links here, at
    // `/{locale}/map`, in SahajCloud's own casing.
    for (const path of ['/fr/map', '/pt-BR/map/nl', '/kn/map']) {
      expect((await fetchPage(path)).status, `${path} should render`).toBe(200)
    }
  })

  it('lists the atlas in the sitemap, on the host that publishes one', async (ctx) => {
    const sitemap = await fetchPage('/sitemap.xml')
    const origin = new URL(sitemap.finalUrl).origin

    // The route itself serves an empty sitemap off the canonical origin, so this is the one host
    // where a missing atlas half is a defect rather than the design (#443). Same predicate as the
    // route, never a `wemeditate.com` literal: two spellings of one rule is the one that drifts.
    ctx.skip(!isCanonicalOrigin(origin), `${origin} publishes no sitemap, by design`)

    expect(sitemap.status, '/sitemap.xml should answer').toBe(200)

    // `/api/atlas/sitemap` answers for the calling key's client, and this site's own client owns
    // no atlas subtree — so a key left on it makes the atlas half a silent empty list.
    // A row sits at the client's `/map` mount, or under a language folder above it.
    const atlas = [...sitemap.html.matchAll(/<loc>([^<]*)<\/loc>/g)]
      .map((match) => new URL(match[1]).pathname.split('/').filter(Boolean))
      .filter((segments) => segments[0] === 'map' || segments[1] === 'map')

    expect(
      atlas.length,
      `${origin}/sitemap.xml lists no URL under /map/ — check PUBLIC__SAHAJ_ATLAS_KEY names the ` +
        'atlas widget service, not this site',
    ).toBeGreaterThan(0)
  })
})
