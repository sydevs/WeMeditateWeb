/**
 * Smoke specs for the class map route (`/map`), against the deployed
 * Cloudflare preview.
 *
 * The atlas itself is a client-side widget, out of reach of a fetch smoke.
 * This pins which URLs answer for it.
 */
import { describe, it, expect } from 'vitest'
import { fetchPage, sitemapLocs } from '@/tests/smoke/_helpers/preview'
import { isCanonicalOrigin } from '@/lib/seo/canonical-origin'
import { matchMapRoute } from '@/lib/atlas/route'
import { localeFromPath } from '@/lib/urls/urls'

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

  it('lists the atlas in the sitemap, on the host that publishes one', async () => {
    const sitemap = await fetchPage('/sitemap.xml')
    const origin = new URL(sitemap.finalUrl).origin

    expect(sitemap.status, '/sitemap.xml should answer').toBe(200)

    // Whether a row is an atlas row is `lib/atlas/route.ts`'s answer, so this spec cannot disagree
    // with the route about where the atlas lives. The locale prefix comes off first, as
    // `+onBeforeRoute` takes it off before the matcher runs.
    const atlas = sitemapLocs(sitemap.html).filter((loc) =>
      matchMapRoute(localeFromPath(new URL(loc).pathname).pathWithoutLocale),
    )

    // Off the canonical origin the route publishes nothing at all, so this asserts the whole
    // document is empty rather than only its atlas half — a preview that started listing URLs
    // would invite the indexing `robots.txt` just refused. Only the indexable host can show the
    // #443 defect: a key naming a client that owns no atlas subtree answers a valid empty list.
    if (!isCanonicalOrigin(origin)) {
      expect(sitemapLocs(sitemap.html), `${origin} should publish no sitemap`).toEqual([])

      return
    }

    expect(
      atlas.length,
      `${origin}/sitemap.xml lists no atlas URL — check PUBLIC__SAHAJ_ATLAS_KEY names the atlas ` +
        'widget service, not this site',
    ).toBeGreaterThan(0)
  })
})
