import { describe, it, expect } from 'vitest'
import { lectureSeo, pageSeo, seoRoute } from './content-seo'
import { renderSeoHead, seoHeadHtml } from './head-html'
import { enT } from '@/lib/i18n/i18n'
import type { Page } from '@/types/payload/payload-types'
import type { LectureData } from '@/lib/content/records/lecture'
import type { SeoHead } from './head'
import { buildAlternates } from './hreflang'
import { CF_PUBLIC_URL } from '@/tests/_helpers/cloudflare-images'

const ORIGIN = 'https://wemeditate.com'

const LECTURE: LectureData = {
  id: 163,
  type: 'full',
  title: 'Interview with Shri Mataji',
  hlsUrl: 'https://video.test/a.m3u8',
  thumbnailUrl: CF_PUBLIC_URL,
  duration: 1170,
  startTime: null,
  stopTime: null,
  subtitles: [],
}

function document(lecture: LectureData = LECTURE) {
  return lectureSeo({
    lecture,
    route: seoRoute(
      { urlParsed: { origin: ORIGIN }, urlPathname: '/lectures/163', locale: 'en' },
      enT,
    ),
  })
}

const head = (lecture: LectureData = LECTURE) => renderSeoHead(document(lecture), ORIGIN)

function graph(html: string): Record<string, unknown>[] {
  const match = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)

  if (!match) {
    throw new Error(`no JSON-LD block in:\n${html}`)
  }

  return (JSON.parse(match[1]) as { '@graph': Record<string, unknown>[] })['@graph']
}

const nodeOf = (html: string, type: string) => graph(html).find((node) => node['@type'] === type)

/** A `/:slug` document, for the claims that are a page's rather than a lecture's. */
function pageDocument(path: string) {
  return pageSeo({
    page: { id: 1, title: 'About', slug: 'about', createdAt: 'x', updatedAt: 'x' } as Page,
    settings: { knowledgePages: [] } as unknown as Parameters<typeof pageSeo>[0]['settings'],
    route: seoRoute({ urlParsed: { origin: ORIGIN }, urlPathname: path, locale: 'en' }, enT),
    locales: [],
  })
}

describe('renderSeoHead', () => {
  it('emits one JSON-LD block, and the document serializes none of its own', () => {
    const html = head()

    expect(document().jsonLd).toBeUndefined()
    expect(html.match(/application\/ld\+json/g)).toHaveLength(1)
    expect(graph(html).length).toBeGreaterThan(1)
  })

  it('duplicates nothing vike-react already writes', () => {
    const html = head()

    expect(html).not.toContain('charset')
    expect(html).not.toContain('name="viewport"')
    expect(html).not.toContain('<title')
    expect(html).not.toContain('name="description"')
  })

  it('links the graph: a WebPage inside the WebSite, published by the Organization', () => {
    const html = head()
    const webPage = nodeOf(html, 'WebPage')
    const webSite = nodeOf(html, 'WebSite')
    const organization = nodeOf(html, 'Organization')

    expect(webPage?.isPartOf).toEqual({ '@id': webSite?.['@id'] })
    expect(webSite?.publisher).toEqual({ '@id': organization?.['@id'] })
    expect(webPage?.inLanguage).toBe('en')
  })

  it('advertises the embed route as the video player', () => {
    expect(nodeOf(head(), 'VideoObject')?.embedUrl).toBe(`${ORIGIN}/lectures/163/embed`)
  })

  it('names the lecture, its poster and its playback duration', () => {
    const video = nodeOf(head(), 'VideoObject')

    expect(video?.name).toBe('Interview with Shri Mataji')
    expect(video?.duration).toBe('PT19M30S')
    expect(String(video?.thumbnailUrl)).toContain('imagedelivery.net')
  })

  it('omits uploadDate, because nothing upstream records one', () => {
    expect(nodeOf(head(), 'VideoObject')).not.toHaveProperty('uploadDate')
  })

  it('claims no page image where the document has none of its own', () => {
    expect(nodeOf(head(), 'WebPage')).not.toHaveProperty('primaryImageOfPage')
  })

  it('emits a WebPage but no VideoObject for a lecture that has not synced', () => {
    const html = head({ ...LECTURE, title: null })

    expect(nodeOf(html, 'WebPage')).toBeDefined()
    expect(nodeOf(html, 'VideoObject')).toBeUndefined()
  })

  it('carries the canonical and the Open Graph the route built', () => {
    const html = head()

    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/lectures/163">`)
    expect(html).toContain('<meta property="og:type" content="video.other">')
    expect(html).toContain('<meta name="twitter:site" content="@wemeditate">')
  })
})

describe('seoHeadHtml', () => {
  const context = (overrides: Record<string, unknown>) =>
    ({
      urlParsed: { origin: ORIGIN },
      urlPathname: '/lectures/163',
      locale: 'en',
      data: { seo: document() },
      ...overrides,
    }) as unknown as Parameters<typeof seoHeadHtml>[0]

  it('publishes nothing under a live preview', () => {
    expect(seoHeadHtml(context({ livePreview: { active: true } }))).toBe('')
  })

  it('publishes nothing for a route that built no document', () => {
    expect(seoHeadHtml(context({ data: {} }))).toBe('')
  })

  it('publishes the head for a content route', () => {
    expect(seoHeadHtml(context({}))).toContain('application/ld+json')
  })
})

describe('the claims Unhead would invent, and does not', () => {
  it('types a page at /about as a WebPage, never an AboutPage', () => {
    // Unhead reads a subtype off the URL. The slug is the editor's to change,
    // so the type is pinned instead.
    const seo = pageDocument('/about')
    const html = renderSeoHead(seo, ORIGIN)

    expect(nodeOf(html, 'WebPage')).toBeDefined()
    expect(html).not.toContain('AboutPage')
  })

  it('names the page as the main entity of its own media', () => {
    const html = head()

    expect(nodeOf(html, 'WebPage')?.mainEntity).toEqual({
      '@id': `${ORIGIN}/lectures/163#video`,
    })
    expect(nodeOf(html, 'VideoObject')?.['@id']).toBe(`${ORIGIN}/lectures/163#video`)
  })
})

/** A head with nothing but the tags under test, so each one stands alone. */
function bare(overrides: Partial<SeoHead> = {}): SeoHead {
  return {
    canonical: `${ORIGIN}/about`,
    alternates: [],
    seoMeta: {},
    ...overrides,
  }
}

describe('the tags around the graph', () => {
  const cluster = (locales: Parameters<typeof buildAlternates>[0]['locales']) =>
    renderSeoHead(
      bare({ alternates: buildAlternates({ origin: ORIGIN, path: '/about', locales }) }),
      ORIGIN,
    )

  it('emits the canonical alone where there is no cluster', () => {
    // A meditation or a lecture carries no per-locale publish state. It still
    // needs a canonical — and an hreflang cluster whose members are not
    // self-canonical is one Google discards, so these ship together.
    const html = cluster([])

    expect(html).toContain('rel="canonical"')
    expect(html).toContain(`href="${ORIGIN}/about"`)
    expect(html).not.toContain('rel="alternate"')
  })

  it('omits the canonical entirely where the route publishes none', () => {
    expect(renderSeoHead(bare({ canonical: null }), ORIGIN)).not.toContain('rel="canonical"')
  })

  it('emits one alternate per advertised locale, plus x-default', () => {
    const html = cluster(['en', 'fr'])

    expect(html).toContain(`<link rel="alternate" hreflang="en" href="${ORIGIN}/about">`)
    expect(html).toContain(`<link rel="alternate" hreflang="fr" href="${ORIGIN}/fr/about">`)
    expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${ORIGIN}/about">`)
  })

  it('spells the attribute lowercase, for crawlers that pattern-match', () => {
    const html = cluster(['en'])

    expect(html).toContain('hreflang=')
    expect(html).not.toContain('hrefLang=')
  })

  it('emits a repeated Open Graph property once per value', () => {
    const html = renderSeoHead(bare({ seoMeta: { ogLocaleAlternate: ['fr', 'de'] } }), ORIGIN)

    expect(html).toContain('<meta property="og:locale:alternate" content="fr">')
    expect(html).toContain('<meta property="og:locale:alternate" content="de">')
  })

  it('keys Open Graph on property and everything else on name', () => {
    const html = renderSeoHead(
      bare({ seoMeta: { articleAuthor: ['Jo'], twitterCard: 'summary_large_image' } }),
      ORIGIN,
    )

    expect(html).toContain('<meta property="article:author" content="Jo">')
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">')
    expect(html).toContain('<meta name="robots"')
  })

  // The host decides what may be indexed, and both directives were pinned nowhere: a preview smoke
  // spec reads only the `noindex` half, because CI points it at a `workers.dev` host.
  it.each([
    ['invites indexing on the real site', ORIGIN, 'max-image-preview:large'],
    ['refuses it on a preview', 'https://abc123-wemeditate.workers.dev', 'noindex'],
  ])('%s', (_label, origin, directive) => {
    expect(renderSeoHead(bare(), origin)).toContain(`<meta name="robots" content="${directive}">`)
  })

  it('names the Twitter account and the App Store app on every published URL', () => {
    const html = renderSeoHead(bare(), ORIGIN)

    expect(html).toContain('<meta name="twitter:site" content="@wemeditate">')
    expect(html).toContain('<meta name="apple-itunes-app" content="app-id=6465684494">')
  })
})

describe('a graph that arrives already serialized', () => {
  // `/map`'s, built upstream where the ownership walk that mints its ids is.
  it('emits the block verbatim, unescaped', () => {
    const html = renderSeoHead(
      bare({ jsonLd: '{"@context":"https://schema.org","@graph":[{"@type":"City"}]}' }),
      ORIGIN,
    )

    expect(html).toContain('application/ld+json')
    // Not HTML-escaped: `&quot;` here would be invalid JSON-LD.
    expect(html).toContain('{"@context":"https://schema.org"')
    expect(html).not.toContain('&quot;')
    expect(graph(html)[0]).toEqual({ '@type': 'City' })
  })

  it('leaves an upstream escape alone rather than turning it back into a tag', () => {
    const html = renderSeoHead(bare({ jsonLd: '{"name":"\\u003c/script\\u003ealert(1)"}' }), ORIGIN)

    expect(html).toContain('\\u003c/script\\u003e')
    expect(html).not.toContain('</script>alert(1)')
  })

  it.each([
    ['a raw closing script tag', '{"name":"</script><img src=x onerror=alert(1)>"}'],
    ['a raw comment opener', '{"name":"<!--"}'],
  ])('drops the block entirely on %s', (_label, jsonLd) => {
    // Fail closed. Reaching here means a producer's escaping regressed. A page
    // that is merely less richly described beats one that executes CMS text.
    const html = renderSeoHead(bare({ jsonLd }), ORIGIN)

    expect(html).not.toContain('application/ld+json')
    expect(html).not.toContain('onerror')
  })
})
