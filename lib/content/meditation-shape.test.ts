import { describe, it, expect, vi, afterEach } from 'vitest'
import type { Meditation } from '@/types/payload/payload-types'
import { parseMeditationFrames, resolveMeditation } from './meditation-shape'

// Minimal Meditation factory. Only the fields resolveMeditation reads matter; the
// rest are stubbed to satisfy the generated type. `frames` is widened because the
// generated type says array while live preview sends the serialized string.
function makeMeditation(
  overrides: Partial<Omit<Meditation, 'frames'>> & { frames?: unknown },
): Meditation {
  return {
    id: 105,
    label: 'Internal admin label',
    locale: 'en',
    narrator: 3,
    type: 'daily',
    updatedAt: '2026-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  } as Meditation
}

const THUMBNAIL = {
  id: 9,
  url: 'https://imagedelivery.net/acct/thumb/public',
  alt: 'A garden',
  width: 1600,
  height: 900,
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('parseMeditationFrames', () => {
  it('reads the json as an array and as the string live preview sends', () => {
    const frames = [{ id: 1, timestamp: 12, url: 'https://cdn/a.jpg' }]

    expect(parseMeditationFrames(frames)).toEqual([
      { timestamp: 12, media: { type: 'image', src: 'https://cdn/a.jpg' } },
    ])
    expect(parseMeditationFrames(JSON.stringify(frames))).toEqual(parseMeditationFrames(frames))
  })

  it('answers no frames for malformed json, a non-array, and nothing', () => {
    expect(parseMeditationFrames('{not json')).toEqual([])
    expect(parseMeditationFrames('{"a":1}')).toEqual([])
    expect(parseMeditationFrames(undefined)).toEqual([])
    expect(parseMeditationFrames(null)).toEqual([])
  })

  it('leaves out a frame with no url, and defaults a missing timestamp to 0', () => {
    expect(
      parseMeditationFrames([{ id: 1, url: '' }, { id: 2 }, { id: 3, url: 'https://cdn/c.jpg' }]),
    ).toEqual([{ timestamp: 0, media: { type: 'image', src: 'https://cdn/c.jpg' } }])
  })

  it('calls an HLS playlist or a video mime type a video, by path and not by query', () => {
    expect(
      parseMeditationFrames([
        { id: 1, timestamp: 0, url: 'https://cdn/v.m3u8?token=abc' },
        { id: 2, timestamp: 1, url: 'https://cdn/v', mimeType: 'application/x-mpegurl' },
        { id: 3, timestamp: 2, url: 'https://cdn/v.mp4', mimeType: 'video/mp4' },
        { id: 4, timestamp: 3, url: 'https://cdn/i.jpg?v=1', mimeType: 'image/jpeg' },
      ]).map((frame) => frame.media.type),
    ).toEqual(['video', 'video', 'video', 'image'])
  })

  it('carries a download fallback and a clip duration only when the frame states one', () => {
    expect(
      parseMeditationFrames([
        {
          id: 1,
          timestamp: 0,
          url: 'https://cdn/v.m3u8',
          downloadUrl: 'https://cdn/v.mp4',
          duration: 8,
        },
        { id: 2, timestamp: 9, url: 'https://cdn/i.jpg' },
      ]),
    ).toEqual([
      {
        timestamp: 0,
        media: {
          type: 'video',
          src: 'https://cdn/v.m3u8',
          fallbackSrc: 'https://cdn/v.mp4',
          duration: 8,
        },
      },
      { timestamp: 9, media: { type: 'image', src: 'https://cdn/i.jpg' } },
    ])
  })

  it('resolves a relative url against SahajCloud, and leaves every other spelling alone', () => {
    vi.stubEnv('PUBLIC__SAHAJCLOUD_URL', 'https://cloud.test')

    expect(
      parseMeditationFrames([
        { id: 1, timestamp: 0, url: '/api/frames/1/file.jpg' },
        { id: 2, timestamp: 1, url: 'https://cdn/a.jpg' },
        { id: 3, timestamp: 2, url: '//cdn/b.jpg' },
        { id: 4, timestamp: 3, url: 'data:image/gif;base64,R0lGOD' },
      ]).map((frame) => frame.media.src),
    ).toEqual([
      'https://cloud.test/api/frames/1/file.jpg',
      'https://cdn/a.jpg',
      '//cdn/b.jpg',
      'data:image/gif;base64,R0lGOD',
    ])
  })

  it('leaves a relative url alone where the build names no SahajCloud', () => {
    expect(parseMeditationFrames([{ id: 1, timestamp: 0, url: '/api/frames/1/file.jpg' }])).toEqual(
      [{ timestamp: 0, media: { type: 'image', src: '/api/frames/1/file.jpg' } }],
    )
  })
})

describe('resolveMeditation', () => {
  it('answers the fields every surface reads', () => {
    expect(
      resolveMeditation(
        makeMeditation({
          title: 'Meditation for Anahat',
          url: 'https://cloud.test/audio.mp3',
          durationMinutes: 19,
          thumbnail: THUMBNAIL as Meditation['thumbnail'],
          frames: [{ id: 1, timestamp: 0, url: 'https://cdn/a.jpg' }],
        }),
      ),
    ).toEqual({
      id: 105,
      title: 'Meditation for Anahat',
      audioUrl: 'https://cloud.test/audio.mp3',
      thumbnail: {
        url: THUMBNAIL.url,
        alt: 'A garden',
        width: 1600,
        height: 900,
        aspectRatio: 'video',
      },
      durationSeconds: 19 * 60,
      frames: [{ timestamp: 0, media: { type: 'image', src: 'https://cdn/a.jpg' } }],
    })
  })

  it('answers a null title for a blank one, and never the internal label', () => {
    expect(resolveMeditation(makeMeditation({ title: '' })).title).toBeNull()
    expect(resolveMeditation(makeMeditation({ title: null })).title).toBeNull()
    expect(resolveMeditation(makeMeditation({})).title).toBeNull()
  })

  it('answers a null thumbnail for a missing or unpublished one', () => {
    expect(resolveMeditation(makeMeditation({})).thumbnail).toBeNull()
    expect(resolveMeditation(makeMeditation({ thumbnail: 9 })).thumbnail).toBeNull()
  })

  it('answers a null duration for 0, which is SahajCloud never having measured one', () => {
    expect(resolveMeditation(makeMeditation({ durationMinutes: 0 })).durationSeconds).toBeNull()
    expect(resolveMeditation(makeMeditation({ durationMinutes: null })).durationSeconds).toBeNull()
    expect(resolveMeditation(makeMeditation({ durationMinutes: 1 })).durationSeconds).toBe(60)
  })

  it('answers a null audio url for a meditation with no recording', () => {
    expect(resolveMeditation(makeMeditation({ url: null })).audioUrl).toBeNull()
  })

  it('falls back to the thumbnail as the only frame, and never over real frames', () => {
    const withThumbnail = { thumbnail: THUMBNAIL as Meditation['thumbnail'] }

    expect(resolveMeditation(makeMeditation(withThumbnail)).frames).toEqual([
      { timestamp: 0, media: { type: 'image', src: THUMBNAIL.url } },
    ])
    expect(
      resolveMeditation(makeMeditation({ ...withThumbnail, frames: '{not json' })).frames,
    ).toEqual([{ timestamp: 0, media: { type: 'image', src: THUMBNAIL.url } }])
    expect(
      resolveMeditation(
        makeMeditation({
          ...withThumbnail,
          frames: [{ id: 1, timestamp: 4, url: 'https://cdn/a.jpg' }],
        }),
      ).frames,
    ).toEqual([{ timestamp: 4, media: { type: 'image', src: 'https://cdn/a.jpg' } }])
  })

  it('answers no frames where there is neither a frame nor a thumbnail', () => {
    expect(resolveMeditation(makeMeditation({})).frames).toEqual([])
  })
})
