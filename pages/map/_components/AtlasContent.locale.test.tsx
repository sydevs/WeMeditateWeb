// @vitest-environment jsdom
/**
 * Proves an atlas page keeps the visitor's locale in its own link graph.
 *
 * The sibling suite renders with no `pageContext`, so every href there is the
 * origin-unknown fallback. Only a rendered locale separates "carries `/fr`"
 * from "still emits the English canonical", and the canonical branch is the
 * normal case — a rung's `url` is populated far more often than not.
 *
 * `vi.mock` is module-wide, so the locale moves through a mutable holder, as
 * in `layouts/LayoutChrome.test.tsx`.
 */

import { describe, it, expect, vi } from 'vitest'
import { act } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import type { AtlasSeoResponse } from '@/types/atlas'
import { anchorFor } from '@/tests/_helpers/markup'

const ORIGIN = 'https://wemeditate.com'

const ctx: { locale: string } = { locale: 'fr' }

vi.mock('vike-react/usePageContext', () => ({
  usePageContext: () => ({ locale: ctx.locale, urlParsed: { origin: ORIGIN } }),
}))

const { AtlasContent, atlasHref } = await import('./AtlasContent')

function regionSeo(overrides: Record<string, unknown> = {}): AtlasSeoResponse {
  return {
    type: 'region',
    id: 5,
    route: '/gb/london',
    locale: 'fr',
    title: 'Londres, Royaume-Uni',
    description: null,
    canonical: `${ORIGIN}/map/gb/london`,
    alternates: [],
    openGraph: {},
    jsonLd: '{}',
    breadcrumbs: [
      { name: 'Royaume-Uni', route: '/gb', url: `${ORIGIN}/map/gb` },
      { name: 'Londres', route: '/gb/london', url: `${ORIGIN}/map/gb/london` },
    ],
    content: {
      name: 'Londres',
      subtitle: 'Grand Londres',
      level: 'city',
      events: [
        {
          id: 1204,
          route: '/gb/london/1204',
          url: `${ORIGIN}/map/gb/london/1204`,
          title: 'Méditation du samedi matin',
          schedule: 'Toutes les semaines le samedi à 9:30',
          address: '12 rue Beethoven, Londres',
          online: false,
        },
      ],
      eventCount: 1,
    },
    ...overrides,
  } as AtlasSeoResponse
}

const render = (seo: AtlasSeoResponse) => renderToStaticMarkup(<AtlasContent seo={seo} />)

const eventSeo = (languages: string[]) =>
  ({
    ...regionSeo(),
    type: 'event',
    content: { title: 'Méditation', languages },
  }) as unknown as AtlasSeoResponse

describe('an atlas page in a non-English locale', () => {
  it('names the languages of a class in the page’s language, never by code', () => {
    ctx.locale = 'fr'

    expect(render(eventSeo(['en', 'fr', 'not a code']))).toContain(
      '<dd>anglais, français et not a code</dd>',
    )
  })

  it('hydrates where the browser names a language differently from the server', async () => {
    ctx.locale = 'fr'
    const app = <AtlasContent seo={eventSeo(['en'])} />
    const container = document.createElement('div')
    const onRecoverableError = vi.fn()

    container.innerHTML = renderToString(app).replace('anglais', 'English')
    await act(async () => void hydrateRoot(container, app, { onRecoverableError }))

    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(container.querySelector('dd')?.textContent).toBe('English')
  })

  it('points a breadcrumb rung at the French spelling of our own canonical', () => {
    ctx.locale = 'fr'

    expect(render(regionSeo())).toContain(`href="/fr/map/gb"`)
  })

  it('points an event card at the French spelling of our own canonical', () => {
    ctx.locale = 'fr'

    expect(render(regionSeo())).toContain(`href="/fr/map/gb/london/1204"`)
  })

  it('leaves a canonical owned by another domain exactly as it is', () => {
    // Ownership is per-subtree. That URL is another site's to spell.
    ctx.locale = 'fr'
    const html = render(
      regionSeo({
        breadcrumbs: [
          { name: 'Royaume-Uni', route: '/gb', url: 'https://other.org/classes/gb' },
          { name: 'Londres', route: '/gb/london', url: `${ORIGIN}/map/gb/london` },
        ],
      }),
    )

    expect(html).toContain(`href="https://other.org/classes/gb"`)
    expect(html).not.toContain(`href="/fr/classes/gb"`)
  })

  it('locale-prefixes the fallback path when no canonical can be published', () => {
    ctx.locale = 'fr'
    const html = render(
      regionSeo({
        breadcrumbs: [
          { name: 'Royaume-Uni', route: '/gb', url: null },
          { name: 'Londres', route: '/gb/london', url: null },
        ],
      }),
    )

    expect(html).toContain(`href="/fr/map/gb"`)
  })
})

describe('an atlas page in English', () => {
  it('links a rung and a card bare, never through an /en redirect', () => {
    // English is served bare, so `/en/map/gb` is a URL that 301s.
    ctx.locale = 'en'
    const html = render(regionSeo())

    expect(html).toContain(`href="/map/gb"`)
    expect(html).toContain(`href="/map/gb/london/1204"`)
    expect(html).not.toContain('/en/map/')
  })
})

describe('a link that leaves this site', () => {
  // The sibling suite proves this with no origin, where every canonical reads
  // as foreign. Only a known origin tells "off-origin" from "cannot tell".
  it('opens a foreign canonical in a new tab, and withholds the referrer', () => {
    ctx.locale = 'en'
    const html = render(
      regionSeo({
        breadcrumbs: [
          { name: 'United Kingdom', route: '/gb', url: 'https://other.org/classes/gb' },
          { name: 'Londres', route: '/gb/london', url: `${ORIGIN}/map/gb/london` },
        ],
      }),
    )
    const rung = anchorFor(html, 'https://other.org/classes/gb')

    expect(rung).toContain('target="_blank"')
    expect(rung).toContain('rel="noopener noreferrer"')
  })

  it('leaves a canonical this site serves as an ordinary internal link', () => {
    ctx.locale = 'en'
    const html = render(regionSeo())

    // Positive first: `not.toContain` on an empty match passes vacuously.
    expect(anchorFor(html, '/map/gb')).toContain('href="/map/gb"')
    expect(html).not.toContain('target=')
    expect(html).not.toContain('rel=')
  })
})

describe('atlasHref', () => {
  it('relativizes a canonical this site serves, for `Link` to prefix', () => {
    expect(atlasHref({ route: '/gb', url: `${ORIGIN}/map/gb` }, ORIGIN)).toBe('/map/gb')
  })

  it('leaves the canonical alone when the origin is unknown', () => {
    expect(atlasHref({ route: '/gb', url: `${ORIGIN}/map/gb` }, null)).toBe(`${ORIGIN}/map/gb`)
  })
})
