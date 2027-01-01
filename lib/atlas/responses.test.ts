import { describe, it, expect } from 'vitest'
import { atlasSeoSchema, atlasSitemapUrlSchema } from './responses'

/** A region answer with every field populated, as SahajCloud sends one. */
const REGION = {
  type: 'region',
  title: 'London, United Kingdom',
  description: 'Free weekly classes in London.',
  canonical: 'https://wemeditate.com/map/gb/london',
  alternates: [{ hreflang: 'en', href: 'https://wemeditate.com/map/gb/london' }],
  openGraph: { 'og:title': 'London' },
  jsonLd: '{"@context":"https://schema.org"}',
  breadcrumbs: [{ name: 'United Kingdom', route: '/gb', url: 'https://wemeditate.com/map/gb' }],
  content: {
    name: 'London',
    subtitle: 'Greater London',
    events: [
      {
        id: 1204,
        title: 'Saturday morning meditation',
        route: '/gb/london/1204',
        url: 'https://wemeditate.com/map/gb/london/1204',
        schedule: 'Every week on Saturday at 9:30 AM',
        address: '12 Beethoven Street, London',
        online: false,
      },
    ],
    eventCount: 1,
  },
}

const parse = (answer: unknown) => atlasSeoSchema.parse(answer)

describe('atlasSeoSchema', () => {
  it('keeps every field this site reads, and drops the ones it does not', () => {
    // `route`, `locale` and `id` are upstream's and nothing here reads them.
    const seo = parse({ ...REGION, route: '/gb/london', locale: 'en', id: 5 })

    expect(seo).toEqual(REGION)
  })

  it.each([
    'description',
    'canonical',
    'alternates',
    'openGraph',
    'jsonLd',
    'breadcrumbs',
  ] as const)('costs only the %s field when that field does not arrive', (field) => {
    const partial: Record<string, unknown> = { ...REGION }

    delete partial[field]
    const seo = parse(partial)

    expect(seo.title).toBe('London, United Kingdom')
    expect(seo.type).toBe('region')
    // An empty or null fallback, never a missing key: the consumers read it straight.
    expect(seo).toHaveProperty(field)
  })

  it('fills every other field of a region, keeping its listing', () => {
    const seo = parse({ ...REGION, content: { events: [] } })

    expect(seo).toMatchObject({
      type: 'region',
      content: { name: '', subtitle: null, events: [], eventCount: 0 },
    })
  })

  it('fills every field of a class', () => {
    const seo = parse({ ...REGION, type: 'event', content: {} })

    expect(seo).toMatchObject({
      type: 'event',
      content: {
        languages: [],
        schedule: '',
        address: '',
        onlineUrl: null,
        website: null,
        paragraphs: [],
        images: [],
      },
    })
  })

  it("reads a class's schedule and address as their one line", () => {
    const content = { schedule: { oneLine: 'Daily at 7 PM', days: [1] }, address: null }

    expect(parse({ ...REGION, type: 'event', content })).toMatchObject({
      content: { schedule: 'Daily at 7 PM', address: '' },
    })
  })

  it('fills the landing page copy that does not arrive', () => {
    expect(parse({ ...REGION, type: 'root', content: {} })).toMatchObject({
      type: 'root',
      content: { paragraphs: [] },
    })
  })

  it('keeps the head of a variant this build cannot draw, and answers no content', () => {
    const seo = parse({ ...REGION, type: 'collection' })

    expect(seo).toMatchObject({ type: 'unknown', content: null, title: 'London, United Kingdom' })
    expect(seo.canonical).toBe(REGION.canonical)
  })

  it('keeps the head of a known variant carrying no content object at all', () => {
    // Better a described page with no body than a failed read, which publishes no head at all.
    const bodyless: Record<string, unknown> = { ...REGION }

    delete bodyless.content
    expect(parse(bodyless)).toMatchObject({ type: 'unknown', content: null })
  })

  it.each([
    ['is missing', undefined],
    ['is not a list', { docs: [] }],
    ['holds no row it can read', [{ id: 'not a number' }]],
  ])('keeps only the head of a region whose class list %s', (_case, events) => {
    // An empty list would render "no classes are listed here" for a region that has some.
    const seo = parse({ ...REGION, content: { ...REGION.content, events } })

    expect(seo).toMatchObject({ type: 'unknown', content: null, title: REGION.title })
  })

  it('keeps every Open Graph tag but the one property it cannot read', () => {
    const seo = parse({
      ...REGION,
      openGraph: { 'og:title': 'London', 'og:image': { url: 'https://img/og.jpg' } },
    })

    expect(seo.openGraph).toEqual({ 'og:title': 'London' })
  })

  it('keeps every row a list can read when one of them cannot be', () => {
    const events = [
      REGION.content.events[0],
      { id: 'not a number' },
      { ...REGION.content.events[0], id: 2 },
    ]

    expect(parse({ ...REGION, content: { ...REGION.content, events } })).toMatchObject({
      content: { events: [{ id: 1204 }, { id: 2 }] },
    })
  })

  it('refuses an answer with no title, because there is then nothing to describe', () => {
    const untitled: Record<string, unknown> = { ...REGION }

    delete untitled.title
    expect(() => parse(untitled)).toThrow()
  })
})

describe('atlasSitemapUrlSchema', () => {
  it('keeps the two fields a `<url>` row publishes, and drops the rest', () => {
    expect(
      atlasSitemapUrlSchema.parse({
        loc: 'https://wemeditate.com/map/gb/london',
        lastmod: '2026-12-01T00:00:00.000Z',
        route: '/gb/london',
      }),
    ).toEqual({ loc: 'https://wemeditate.com/map/gb/london', lastmod: '2026-12-01T00:00:00.000Z' })
  })

  it('keeps a row whose lastmod is absent, which publishes no <lastmod>', () => {
    expect(atlasSitemapUrlSchema.parse({ loc: 'https://wemeditate.com/map' })).toEqual({
      loc: 'https://wemeditate.com/map',
      lastmod: null,
    })
  })

  it('refuses a row with no URL to publish', () => {
    expect(() => atlasSitemapUrlSchema.parse({ loc: '' })).toThrow()
    expect(() => atlasSitemapUrlSchema.parse({ lastmod: '2026-12-01T00:00:00.000Z' })).toThrow()
  })
})
