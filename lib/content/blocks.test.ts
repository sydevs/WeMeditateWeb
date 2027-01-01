import { describe, it, expect } from 'vitest'
import {
  contentIndexCard,
  contentIndexTrack,
  lectureChoiceFacets,
  pageTagFacets,
  populatedImage,
} from './blocks'
import { documentHref } from '@/lib/urls/document-routes'

/** A populated Cloudflare image (1600×900, about 16:9, maps to `video`). */
const cfImage = (over: Record<string, unknown> = {}) => ({
  id: 1,
  url: 'https://imagedelivery.net/acct/img/',
  alt: 'Alt text',
  width: 1600,
  height: 900,
  ...over,
})

describe('populatedImage', () => {
  it('resolves a populated image with nearest aspect ratio', () => {
    expect(populatedImage(cfImage())).toEqual({
      url: 'https://imagedelivery.net/acct/img/',
      alt: 'Alt text',
      width: 1600,
      height: 900,
      aspectRatio: 'video',
    })
  })

  it('returns null for a bare id or an image with no url', () => {
    expect(populatedImage(42)).toBeNull()
    expect(populatedImage(cfImage({ url: '' }))).toBeNull()
    expect(populatedImage(null)).toBeNull()
  })

  it('carries a credit trimmed, and none for the "" SahajCloud stores when unset', () => {
    expect(populatedImage(cfImage({ credit: 'Ma Lin, 13th century ' }))?.credit).toBe(
      'Ma Lin, 13th century',
    )
    expect(populatedImage(cfImage({ credit: '' }))?.credit).toBeUndefined()
    expect(populatedImage(cfImage({ credit: null }))?.credit).toBeUndefined()
  })
})

describe('contentIndexCard', () => {
  /** A card as `resolveList` builds one: the collection decides the link. */
  const cardFor = (
    doc: Parameters<typeof contentIndexCard>[0] & Record<string, unknown>,
    collection: 'pages' | 'meditations' | 'lectures',
    card: { playButton?: boolean; tags?: { id: string; label: string }[] } = {},
  ) => contentIndexCard(doc, { href: documentHref(collection, doc), ...card })

  it('routes pages by their nested path and meditations by id', () => {
    expect(
      cardFor({ id: 2, slug: 'guide', path: 'learn/guide', title: 'Guide' }, 'pages'),
    ).toMatchObject({ href: '/learn/guide', playButton: false })

    expect(cardFor({ id: 5, title: 'Med' }, 'meditations', { playButton: true })).toMatchObject({
      href: '/meditations/5',
      playButton: true,
    })
  })

  it('drops a document with no title, which would render a link with no words', () => {
    // WCAG 2.1 SC 2.4.4: a link nothing can announce. `Meditations.title` is a virtual upstream
    // fallback that can be null, and `pages.title` is an editor's field.
    expect(cardFor({ id: 5, title: null, label: 'morning-med-5' }, 'meditations')).toBeNull()
    expect(cardFor({ id: 2, slug: 'x', path: 'x', title: '' }, 'pages')).toBeNull()
  })

  it('routes lectures by id (/lectures/:id)', () => {
    expect(cardFor({ id: 7, title: 'Lecture' }, 'lectures')).toMatchObject({
      href: '/lectures/7',
      playButton: false,
    })
  })

  it('draws the image its caller supplies, falling back to the title for its words', () => {
    const doc = { id: 7, title: 'Lecture' }

    expect(
      contentIndexCard(doc, { href: '/lectures/7', image: populatedImage(cfImage()) }),
    ).toMatchObject({
      thumbnailSrc: 'https://imagedelivery.net/acct/img/',
      thumbnailAlt: 'Alt text',
      aspectRatio: 'video',
    })
    expect(
      contentIndexCard(doc, { href: '/lectures/7', image: { url: 'https://img.example/mq.jpg' } }),
    ).toMatchObject({ thumbnailSrc: 'https://img.example/mq.jpg', thumbnailAlt: 'Lecture' })
    expect(contentIndexCard(doc, { href: '/lectures/7', image: null })?.thumbnailSrc).toBe('')
  })

  it('carries the facets and play button its caller supplies, and omits absent tags', () => {
    const doc = { id: 2, slug: 'guide', path: 'guide', title: 'Guide' }

    expect(
      contentIndexCard(doc, { href: '/guide', tags: [{ id: 'wisdom', label: 'Wisdom' }] })?.tags,
    ).toEqual([{ id: 'wisdom', label: 'Wisdom' }])
    expect(contentIndexCard(doc, { href: '/guide' })?.tags).toBeUndefined()
  })
})

describe('pageTagFacets', () => {
  it('labels each known page tag from SahajCloud, omitting a tag this build has no key for', () => {
    expect(
      pageTagFacets({ tags: ['wisdom', 'technique', 'bogus'] }, { wisdom: 'Sagesse' }),
    ).toEqual([
      { id: 'wisdom', label: 'Sagesse' },
      // A label the caller did not supply shows the identifier, not an empty pill.
      { id: 'technique', label: 'technique' },
    ])
  })

  it('omits the field entirely when the page carries no tag', () => {
    expect(pageTagFacets({})).toBeUndefined()
    expect(pageTagFacets({ tags: ['bogus'] })).toBeUndefined()
  })
})

describe('lectureChoiceFacets', () => {
  it('keeps a choice with a title, and drops one without', () => {
    expect(
      lectureChoiceFacets({
        userChoices: [
          { id: 3, title: 'Calm' },
          { id: 99, title: null },
          { id: 4, title: '' },
        ],
      }),
    ).toEqual([{ id: '3', label: 'Calm' }])
  })

  it('omits the field entirely when no choice has a title', () => {
    expect(lectureChoiceFacets({ userChoices: [] })).toBeUndefined()
    expect(lectureChoiceFacets({ userChoices: [{ id: 99, title: null }] })).toBeUndefined()
  })
})

describe('contentIndexTrack', () => {
  const album = (over: Record<string, unknown> = {}) => ({
    id: 1,
    artist: 'Nightingale',
    artistUrl: 'https://example.com/artist',
    artwork: cfImage(),
    ...over,
  })

  it('maps a song doc to a playable Track (stored duration, tags as id/label facets)', () => {
    const track = contentIndexTrack({
      id: 10,
      title: 'Raga',
      url: 'https://cdn/audio.mp3',
      duration: 212,
      album: album(),
      tags: [
        { id: 1, slug: 'strings', title: 'Strings' },
        42,
        { id: 2, slug: 'vocal', title: 'Vocal' },
      ],
    })

    expect(track).toEqual({
      url: 'https://cdn/audio.mp3',
      title: 'Raga',
      credit: 'Nightingale',
      creditURL: 'https://example.com/artist',
      thumbnailURL: 'https://imagedelivery.net/acct/img/',
      duration: 212,
      tags: [
        { id: 'strings', label: 'Strings' },
        { id: 'vocal', label: 'Vocal' },
      ],
    })
  })

  it('falls back to 0 for a song SahajCloud stores no length for', () => {
    // `0` is what Playlist reads as "unknown" and prints nothing for.
    // SahajCloud stores null for a song whose audio it could not measure.
    const song = { id: 10, title: 'Raga', url: 'https://cdn/audio.mp3' }

    expect(contentIndexTrack({ ...song, duration: null })?.duration).toBe(0)
  })

  it('labels a song tag from its SahajCloud title, falling back to the slug', () => {
    // The label used to be title-cased from the slug, which only ever
    // produced English. An untitled tag now shows its slug instead.
    const track = contentIndexTrack({
      id: 10,
      title: 'Raga',
      url: 'https://cdn/audio.mp3',
      tags: [
        { id: 1, slug: 'wind-instruments', title: 'Instruments à vent' },
        { id: 2, slug: 'vocal' },
      ],
    })

    expect(track?.tags).toEqual([
      { id: 'wind-instruments', label: 'Instruments à vent' },
      { id: 'vocal', label: 'vocal' },
    ])
  })

  it('returns null for a song with no playable url', () => {
    expect(contentIndexTrack({ id: 10, title: 'Raga', album: album() })).toBeNull()
  })

  it('degrades gracefully when the album is a bare id (no credit/artwork)', () => {
    const track = contentIndexTrack({ id: 10, title: 'Raga', url: 'https://cdn/a.mp3', album: 5 })

    expect(track).toMatchObject({ credit: '', creditURL: '', thumbnailURL: '', tags: [] })
  })

  it("falls back to the song's own thumbnailURL when the album has no artwork", () => {
    const track = contentIndexTrack({
      id: 10,
      title: 'Raga',
      url: 'https://cdn/a.mp3',
      album: { id: 1, artist: 'Nightingale', artwork: 99 }, // artwork unpopulated (bare id)
      thumbnailURL: 'https://cdn/song-thumb.jpg',
    })

    expect(track?.thumbnailURL).toBe('https://cdn/song-thumb.jpg')
  })
})
