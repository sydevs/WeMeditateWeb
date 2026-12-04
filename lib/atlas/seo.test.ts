import { describe, it, expect } from 'vitest'
import { atlasSeo, type AtlasRoute } from './seo'
import { renderSeoHead } from '@/lib/seo/head-html'
import type { AtlasSeoResponse } from '@/types/atlas'
import type { Locale } from '@/types/sahajcloud'

const ORIGIN = 'https://wemeditate.com'

/** The locales the site offers, which is the cluster every atlas URL carries. */
const OFFERED: Locale[] = ['en', 'fr']

/** A region answer with every head-bearing field populated. */
function regionSeo(overrides: Partial<AtlasSeoResponse> = {}): AtlasSeoResponse {
  return {
    type: 'region',
    id: 5,
    route: '/gb/london',
    locale: 'en',
    title: 'London, United Kingdom',
    description: null,
    canonical: `${ORIGIN}/map/gb/london`,
    // Upstream's own cluster, which varies `?locale=`. This host serves a
    // language at a path prefix, so none of these rows may be published.
    alternates: [
      { hreflang: 'en', href: `${ORIGIN}/map/gb/london?locale=en` },
      { hreflang: 'fr', href: `${ORIGIN}/map/gb/london?locale=fr` },
      { hreflang: 'x-default', href: `${ORIGIN}/map/gb/london` },
    ],
    openGraph: {
      'og:type': 'website',
      'og:title': 'London, United Kingdom',
      'og:locale': 'en',
      'og:url': `${ORIGIN}/map/gb/london`,
    },
    jsonLd: '{"@context":"https://schema.org","@graph":[{"@type":"City","name":"London"}]}',
    breadcrumbs: [],
    content: { name: 'London', subtitle: null, level: 'city', events: [], eventCount: 0 },
    ...overrides,
  } as AtlasSeoResponse
}

const doc = (seo: AtlasSeoResponse, route: Partial<AtlasRoute> = {}) =>
  atlasSeo(seo, { origin: ORIGIN, locale: 'en', locales: OFFERED, ...route })

const render = (seo: AtlasSeoResponse, route: Partial<AtlasRoute> = {}) =>
  renderSeoHead(doc(seo, route), ORIGIN)

describe('atlasSeo', () => {
  it('publishes the endpoint path at the default locale, unprefixed', () => {
    // English is served bare, so the document a crawler reaches and the URL it
    // is told to index are the same one.
    const html = render(regionSeo())

    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/map/gb/london">`)
  })

  it('canonicalises a localized page to its own locale-prefixed URL', () => {
    // #381: every non-default locale named the English page its canonical, so
    // the French page asked Google to index the English one in its place.
    const html = render(regionSeo(), { locale: 'fr' })

    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/fr/map/gb/london">`)
    expect(html).toContain(`<meta property="og:url" content="${ORIGIN}/fr/map/gb/london">`)
  })

  it('advertises the locale-prefixed cluster a content page publishes', () => {
    const html = render(regionSeo(), { locale: 'fr' })

    expect(html).toContain(`<link rel="alternate" hreflang="en" href="${ORIGIN}/map/gb/london">`)
    expect(html).toContain(`<link rel="alternate" hreflang="fr" href="${ORIGIN}/fr/map/gb/london">`)
    expect(html).toContain(
      `<link rel="alternate" hreflang="x-default" href="${ORIGIN}/map/gb/london">`,
    )
  })

  it('publishes no `?locale=` URL of upstream’s', () => {
    // The atlas endpoint varies its own cluster by query. This site does not
    // serve those URLs, so advertising them names pages that do not exist.
    expect(render(regionSeo(), { locale: 'fr' })).not.toContain('?locale=')
  })

  it('keeps an off-origin canonical, and publishes it alone', () => {
    // Ownership is per subtree, so a region can legitimately canonicalise to
    // another national site. A page pointing elsewhere is in no cluster of ours.
    const elsewhere = 'https://sahajayoga.fr/carte/fr/paris'
    const html = render(regionSeo({ canonical: elsewhere }), { locale: 'fr' })

    expect(html).toContain(`<link rel="canonical" href="${elsewhere}">`)
    expect(html).not.toContain('rel="alternate"')
    expect(html).toContain(`<meta property="og:url" content="${elsewhere}">`)
  })

  it('publishes no canonical when no owner can publish one', () => {
    const html = render(regionSeo({ canonical: null, alternates: [] }))

    expect(html).not.toContain('rel="canonical"')
    expect(html).not.toContain('rel="alternate"')
  })

  it('publishes the upstream canonical alone outside a Vike app', () => {
    // A guessed origin is worse than none, and the endpoint's URL is absolute.
    const html = renderSeoHead(
      atlasSeo(regionSeo(), { origin: null, locale: 'fr', locales: OFFERED }),
      ORIGIN,
    )

    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/map/gb/london">`)
    expect(html).not.toContain('rel="alternate"')
  })

  it('carries the title and description the endpoint wrote, for vike-react to emit', () => {
    // `<title>`, the description, `og:title` and `og:description` are the two
    // vike-react settings, read off this document (lib/seo/head-settings.ts).
    const seo = doc(regionSeo({ description: 'Classes in London' }))

    expect(seo.title).toBe('London, United Kingdom')
    expect(seo.description).toBe('Classes in London')
  })

  it.each(['og:title', 'og:description'])(
    'leaves %s to those settings, so the tag is not emitted twice',
    (property) => {
      const html = render(
        regionSeo({
          openGraph: {
            'og:type': 'website',
            'og:title': 'London',
            'og:description': 'Classes in London',
            'og:image': 'https://img.test/a.jpg',
            'og:image:alt': 'A class',
          },
        }),
      )

      expect(html).not.toContain(`property="${property}"`)
      // The alt has no setting of its own, so it is ours to emit.
      expect(html).toContain('property="og:image:alt"')
    },
  )

  it('emits the share image and the card that promises it', () => {
    // vike-react emitted both from its `image` setting until this document
    // replaced that call. A card promising a large image and carrying none
    // renders as an empty box.
    const html = render(
      regionSeo({ openGraph: { 'og:type': 'website', 'og:image': 'https://img.test/a.jpg' } }),
    )

    expect(html).toContain('<meta property="og:image" content="https://img.test/a.jpg">')
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">')
  })

  it('promises no card where the atlas sends no image', () => {
    expect(render(regionSeo())).not.toContain('twitter:card')
  })

  it('publishes the graph the endpoint serialized, verbatim', () => {
    const html = render(regionSeo())

    expect(html).toContain('application/ld+json')
    expect(html).toContain('{"@context":"https://schema.org"')
    expect(html).not.toContain('&quot;')
  })

  it('refuses a block whose upstream escaping regressed', () => {
    const html = render(regionSeo({ jsonLd: '{"a":"</script><img src=x onerror=alert(1)>"}' }))

    expect(html).not.toContain('application/ld+json')
    expect(html).not.toContain('onerror')
  })

  it('describes the atlas root rather than letting it fall back to the site', () => {
    // #64: `/map` inherited the global site title and emitted no canonical, so
    // the front door of the atlas read to a crawler as a copy of the homepage.
    // French on purpose: the root is the one atlas answer upstream localizes,
    // and the URL it is served at is this site's to spell.
    const root = regionSeo({
      type: 'root',
      id: null,
      route: '/',
      locale: 'fr',
      title: 'Trouvez un cours de méditation',
      description: 'Des cours gratuits, partout dans le monde.',
      canonical: `${ORIGIN}/map`,
      alternates: [{ hreflang: 'x-default', href: `${ORIGIN}/map` }],
      content: { paragraphs: ['Des bénévoles animent chaque cours.'] },
    } as Partial<AtlasSeoResponse>)
    const seo = doc(root, { locale: 'fr' })
    const html = render(root, { locale: 'fr' })

    expect(seo.title).toBe('Trouvez un cours de méditation')
    expect(seo.description).toBe('Des cours gratuits, partout dans le monde.')
    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/fr/map">`)
    expect(html).toContain(`<link rel="alternate" hreflang="en" href="${ORIGIN}/map">`)
    expect(html).toContain(`<link rel="alternate" hreflang="fr" href="${ORIGIN}/fr/map">`)
  })
})

describe('atlasSeo with a native-letter region', () => {
  const PATH = '/map/bg/%D1%81%D0%BE%D1%84%D0%B8%D1%8F'

  it.each([
    ['percent-encoded (webUrl)', `${ORIGIN}${PATH}`],
    ['raw (webPath spelling)', `${ORIGIN}/map/bg/софия`],
  ])(
    'emits an encoded canonical and hreflang cluster from a Cyrillic URL that arrives %s',
    (_l, url) => {
      const html = render(regionSeo({ canonical: url }), { locale: 'bg' })

      expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/bg${PATH}">`)
      expect(html).toContain(`<link rel="alternate" hreflang="fr" href="${ORIGIN}/fr${PATH}">`)
      expect(html).not.toContain('софия')
      expect(html).not.toContain('%25')
    },
  )

  it('encodes a Latin-diacritic canonical once', () => {
    const path = '/map/de/trier/universit%C3%A4t-trier/1998'
    const raw = doc(regionSeo({ canonical: `${ORIGIN}/map/de/trier/universität-trier/1998` }))

    expect(raw.canonical).toBe(`${ORIGIN}${path}`)
    expect(doc(regionSeo({ canonical: `${ORIGIN}${path}` })).canonical).toBe(`${ORIGIN}${path}`)
  })
})
