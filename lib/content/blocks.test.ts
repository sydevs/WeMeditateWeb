import { describe, it, expect } from 'vitest'
import {
  contentIndexCard,
  contentIndexTrack,
  meditationCardsFromUserChoices,
  populatedImage,
} from './blocks'

/** A populated Cloudflare image (1600×900, about 16:9, maps to `video`). */
const cfImage = (over: Record<string, unknown> = {}) => ({
  id: 1,
  url: 'https://imagedelivery.net/acct/img/',
  alt: 'Alt text',
  width: 1600,
  height: 900,
  ...over,
})

const page = (id: number, slug: string, title: string, description?: string) => ({
  id,
  slug,
  title,
  meta: { description: description ?? null },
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
  it('routes pages by slug and meditations by id', () => {
    expect(
      contentIndexCard(
        { id: 2, slug: 'guide', title: 'Guide', meta: { image: cfImage() } },
        'pages',
      ),
    ).toMatchObject({ href: '/guide', playButton: false })

    expect(
      contentIndexCard(
        { id: 5, title: 'Med', thumbnail: cfImage(), durationMinutes: 8 },
        'meditations',
      ),
    ).toMatchObject({ href: '/meditations/5', playButton: true, durationMinutes: 8 })
  })

  it('routes lectures by id (/lectures/:id)', () => {
    expect(
      contentIndexCard({ id: 7, title: 'Lecture', thumbnail: cfImage() }, 'lectures'),
    ).toMatchObject({ href: '/lectures/7', playButton: false })
  })

  it('uses the /for-audience feed thumbnailUrl string when there is no thumbnail relationship', () => {
    const card = contentIndexCard(
      { id: 7, title: 'Lecture', thumbnailUrl: 'https://img.example/mq.jpg' },
      'lectures',
    )

    expect(card).toMatchObject({
      href: '/lectures/7',
      thumbnailSrc: 'https://img.example/mq.jpg',
    })
  })

  it('returns null when the doc has no id', () => {
    expect(contentIndexCard({ title: 'x' }, 'pages')).toBeNull()
  })

  it('attaches page-tag facets with display labels, omitting unknown tags', () => {
    const card = contentIndexCard(
      { id: 2, slug: 'guide', title: 'Guide', tags: ['wisdom', 'technique', 'bogus'] },
      'pages',
      { wisdom: 'Wisdom', technique: 'Technique' },
    )

    expect(card?.tags).toEqual([
      { id: 'wisdom', label: 'Wisdom' },
      { id: 'technique', label: 'Technique' },
    ])
  })

  it('falls back to the enum value when a page-tag label is missing', () => {
    // A SahajCloud gap must show the identifier, not an empty pill.
    const card = contentIndexCard(
      { id: 2, slug: 'guide', title: 'Guide', tags: ['wisdom'] },
      'pages',
    )

    expect(card?.tags).toEqual([{ id: 'wisdom', label: 'wisdom' }])
  })

  it('labels page-tag facets from SahajCloud, in the page locale', () => {
    const card = contentIndexCard(
      { id: 2, slug: 'guide', title: 'Guide', tags: ['wisdom'] },
      'pages',
      {
        wisdom: 'Sagesse',
      },
    )

    expect(card?.tags).toEqual([{ id: 'wisdom', label: 'Sagesse' }])
  })

  it('attaches lecture facets from populated user-choices (dropping bare ids / empty titles)', () => {
    const card = contentIndexCard(
      {
        id: 7,
        title: 'Lecture',
        userChoices: [{ id: 3, title: 'Calm' }, 99, { id: 4, title: '' }],
      },
      'lectures',
    )

    expect(card?.tags).toEqual([{ id: '3', label: 'Calm' }])
  })

  it('omits tags entirely when none resolve', () => {
    const card = contentIndexCard({ id: 2, slug: 'guide', title: 'Guide' }, 'pages')

    expect(card?.tags).toBeUndefined()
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

describe('meditationCardsFromUserChoices', () => {
  const med = (over: Record<string, unknown> = {}) => ({
    id: 105,
    label: 'Morning med-5 min',
    duration: 297, // seconds → 5 min
    thumbnail: cfImage({ alt: '' }), // meditation thumbnails carry no alt
    ...over,
  })

  it('flattens a category into meditation cards tagged by the user-choice', () => {
    const cards = meditationCardsFromUserChoices([
      {
        id: 25,
        title: '5 min',
        morningMeditation: med(),
        afternoonMeditation: 999, // bare id → skipped
        eveningMeditation: null,
      },
    ])

    expect(cards).toEqual([
      {
        id: 105,
        title: 'Morning med-5 min',
        href: '/meditations/105',
        thumbnailSrc: 'https://imagedelivery.net/acct/img/',
        thumbnailAlt: 'Morning med-5 min',
        aspectRatio: expect.any(String),
        playButton: true,
        durationMinutes: 5, // derived from duration (297s)
        tags: [{ id: '25', label: '5 min' }],
      },
    ])
  })

  it('omits a sub-minute / zero duration rather than showing a "0 min" badge', () => {
    const [subMinute] = meditationCardsFromUserChoices([
      { id: 25, title: '5 min', morningMeditation: med({ duration: 20 }) }, // 20s → 0 min
    ])
    const [explicitZero] = meditationCardsFromUserChoices([
      { id: 26, title: '5-10 min', morningMeditation: med({ durationMinutes: 0, duration: 0 }) },
    ])

    expect(subMinute.durationMinutes).toBeUndefined()
    expect(explicitZero.durationMinutes).toBeUndefined()
  })

  it('prefers an explicit durationMinutes and the meditation title over its label', () => {
    const [card] = meditationCardsFromUserChoices([
      {
        id: 26,
        title: '5-10 min',
        morningMeditation: med({ title: 'Feel Harmony', durationMinutes: 10, duration: 600 }),
      },
    ])

    expect(card).toMatchObject({ title: 'Feel Harmony', durationMinutes: 10 })
  })

  it('dedupes a meditation shared across categories, merging both facets', () => {
    const cards = meditationCardsFromUserChoices([
      { id: 25, title: '5 min', morningMeditation: med({ id: 44 }) },
      { id: 26, title: '5-10 min', eveningMeditation: med({ id: 44 }) },
    ])

    expect(cards).toHaveLength(1)
    expect(cards[0].id).toBe(44)
    expect(cards[0].tags).toEqual([
      { id: '25', label: '5 min' },
      { id: '26', label: '5-10 min' },
    ])
  })

  it('skips categories without an id/title and slots that are bare ids', () => {
    expect(
      meditationCardsFromUserChoices([
        { title: '', morningMeditation: med() }, // no title
        { id: 27, title: '10-15 min', morningMeditation: 500 }, // bare-id slot
      ]),
    ).toEqual([])
  })
})
