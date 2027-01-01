import { describe, it, expect } from 'vitest'
import { toTrack, type AlbumFields } from './song'

describe('toTrack', () => {
  const album = (over: Partial<AlbumFields> = {}): AlbumFields => ({
    artist: 'Nightingale',
    artistUrl: 'https://example.com/artist',
    artwork: { url: 'https://imagedelivery.net/acct/img/' },
    ...over,
  })

  it('maps a song doc to a playable Track (stored duration, tags as id/label facets)', () => {
    const track = toTrack({
      title: 'Raga',
      url: 'https://cdn/audio.mp3',
      duration: 212,
      album: album(),
      tags: [{ slug: 'strings', title: 'Strings' }, 42, { slug: 'vocal', title: 'Vocal' }],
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
    const song = { title: 'Raga', url: 'https://cdn/audio.mp3', album: 5 }

    expect(toTrack({ ...song, duration: null })?.duration).toBe(0)
  })

  it('labels a song tag from its SahajCloud title, falling back to the slug', () => {
    // The label used to be title-cased from the slug, which only ever
    // produced English. An untitled tag now shows its slug instead.
    const track = toTrack({
      title: 'Raga',
      url: 'https://cdn/audio.mp3',
      album: 5,
      tags: [
        { slug: 'wind-instruments', title: 'Instruments à vent' },
        { slug: 'vocal', title: '' },
      ],
    })

    expect(track?.tags).toEqual([
      { id: 'wind-instruments', label: 'Instruments à vent' },
      { id: 'vocal', label: 'vocal' },
    ])
  })

  it('returns null for a song with no playable url', () => {
    expect(toTrack({ title: 'Raga', album: album() })).toBeNull()
  })

  it('degrades gracefully when the album is a bare id (no credit/artwork)', () => {
    const track = toTrack({ title: 'Raga', url: 'https://cdn/a.mp3', album: 5 })

    expect(track).toMatchObject({ credit: '', creditURL: '', thumbnailURL: '', tags: [] })
  })

  it("falls back to the song's own thumbnailURL when the album has no artwork", () => {
    const track = toTrack({
      title: 'Raga',
      url: 'https://cdn/a.mp3',
      album: album({ artwork: 99 }), // artwork unpopulated (bare id)
      thumbnailURL: 'https://cdn/song-thumb.jpg',
    })

    expect(track?.thumbnailURL).toBe('https://cdn/song-thumb.jpg')
  })
})
