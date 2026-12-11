/**
 * Named without the `+` its subject carries. Vike loads every `+`-prefixed
 * file under `pages/` as a config file, and rejects one that exports no
 * `route` and no `default`. That failure shows up in the build, not the
 * test run. This test still lives next to its subject.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { MapPageData } from './+data'
import type { AtlasSeoResponse } from '@/types/atlas'
import { atlasSeo } from '@/lib/atlas/seo'

const pageData: { current: MapPageData } = { current: null as unknown as MapPageData }

vi.mock('vike-react/useData', () => ({ useData: () => pageData.current }))

const { Page } = await import('./+Page')

const atlas = {
  type: 'region',
  id: 5,
  route: '/gb/london',
  locale: 'en',
  title: 'London, United Kingdom',
  description: null,
  canonical: 'https://wemeditate.com/map/gb/london',
  alternates: [],
  openGraph: {},
  jsonLd: '{}',
  breadcrumbs: [],
  content: { name: 'London', subtitle: null, level: 'city', events: [], eventCount: 0 },
} as unknown as AtlasSeoResponse

function render(data: Partial<MapPageData>) {
  pageData.current = {
    atlas,
    seo: atlas ? atlasSeo(atlas) : null,
    settings: {} as MapPageData['settings'],
    base: '/map',
    ...data,
  }

  return renderToStaticMarkup(<Page />)
}

beforeEach(() => {
  vi.stubEnv('PUBLIC__SAHAJ_ATLAS_KEY', 'pk_test')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('the atlas page', () => {
  it('renders the content as children of <sahaj-atlas>', () => {
    // The whole architecture: the loader adopts this element, and React's
    // own createRoot replaces its children when the widget mounts. A
    // crawler reads real content in the real document, at the real URL.
    const html = render({})

    expect(html).toMatch(/<sahaj-atlas[^>]*>.*London.*<\/sahaj-atlas>/s)
  })

  it('sizes the element so the widget contains its map instead of taking the viewport', () => {
    // The opt-in for contained map mode (SahajAtlasWeb#170). Without a
    // definite height, the map becomes `position: fixed` over the whole
    // window. The site's sticky nav then paints on top of it.
    const html = render({})
    const tag = html.match(/<sahaj-atlas[^>]*>/)?.[0] ?? ''

    expect(tag).toContain('block')
    // Use `height`, never `min-height`. A min-height box engages
    // containment, but then resolves to zero, and the widget refuses and
    // renders uncontained. The definite value comes from LayoutMap
    // (`h-dvh` column, `flex-1 min-h-0` main), so `h-full` here resolves,
    // instead of falling back to auto.
    expect(tag).toContain('h-full')
    expect(tag).not.toContain('min-h-')
  })

  it('mounts the loader after the element, as a module without async or defer', () => {
    // The loader reads its own script tag for its settings, which async/defer
    // would hide from it.
    const html = render({})

    expect(html).toContain('type="module"')
    expect(html).toContain('https://sahajatlas.com/auto.js?')
    // `embed.js` exists, but it is what the loader fetches. Installing it
    // is the documented way to get a 404.
    expect(html).not.toContain('embed.js')
    expect(html).not.toContain('async')
    expect(html).not.toContain('defer')
    expect(html.indexOf('</sahaj-atlas>')).toBeLessThan(html.indexOf('auto.js'))
  })

  it.each(['/map', '/fr/map'])(
    'sends the key, path routing and the page %s as its base, and no route, which the page address says',
    (base) => {
      const src = render({ base })
        .match(/<script src="([^"]+)"/)![1]
        .replace(/&amp;/g, '&')

      expect(Object.fromEntries(new URL(src).searchParams)).toEqual({
        key: 'pk_test',
        routing: 'path',
        base,
      })
    },
  )

  it('renders a complete document with no key, just without the upgrade', () => {
    vi.stubEnv('PUBLIC__SAHAJ_ATLAS_KEY', '')

    const html = render({})

    expect(html).not.toContain('auto.js')
    // The indexable half does not depend on the widget.
    expect(html).toContain('London')
  })

  it('still renders the element when there is no server content to put in it', () => {
    // A route whose document we could not read: the widget is what most
    // visitors see, and it fetches its own data.
    const html = render({ atlas: null, seo: null })

    expect(html).toMatch(/<sahaj-atlas[^>]*>/)
    expect(html).toContain('auto.js')
  })
})
