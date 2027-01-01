import { describe, it, expect, vi, afterEach } from 'vitest'
import type { Meditation } from '@/types/payload/payload-types'
import { toMeditationData } from './meditation-data'

// Minimal Meditation factory. Only the fields toMeditationData reads matter; the
// rest are stubbed to satisfy the generated type. `frames` is widened because that
// type leaves out the `Frame` fields a read spreads over each keyframe.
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

/** The player's frames for these keyframes, as SahajCloud answers them. */
const framesOf = (...frames: Record<string, unknown>[]) =>
  toMeditationData(makeMeditation({ frames })).frames

describe('the frames of a meditation', () => {
  it('leaves out a frame with no url, as one SahajCloud could not read', () => {
    expect(
      framesOf(
        { id: 1, timestamp: 0 },
        { id: 2, timestamp: 3, url: null },
        { id: 3, timestamp: 9, url: 'https://cdn/c.jpg' },
      ),
    ).toEqual([{ timestamp: 9, media: { type: 'image', src: 'https://cdn/c.jpg' } }])
  })

  it('calls a video mime type or an HLS playlist a video, by path and not by query', () => {
    expect(
      framesOf(
        { id: 1, timestamp: 0, url: 'https://cdn/v.m3u8?token=abc' },
        { id: 2, timestamp: 1, url: 'https://cdn/v', mimeType: 'video/mp4' },
        { id: 3, timestamp: 2, url: 'https://cdn/i.jpg?v=.m3u8', mimeType: 'image/jpeg' },
      ).map((frame) => frame.media.type),
    ).toEqual(['video', 'video', 'image'])
  })

  it('carries the MP4 for a browser that cannot play HLS, and a clip length where there is one', () => {
    expect(
      framesOf(
        {
          id: 1,
          timestamp: 0,
          url: 'https://cdn/v.m3u8',
          mp4Url: 'https://cdn/v.mp4',
          duration: 8,
        },
        { id: 2, timestamp: 9, url: 'https://cdn/i.jpg', mp4Url: null, duration: null },
      ),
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

  it('resolves a relative url against SahajCloud, and leaves an absolute one alone', () => {
    vi.stubEnv('PUBLIC__SAHAJCLOUD_URL', 'https://cloud.test')

    expect(
      framesOf(
        { id: 1, timestamp: 0, url: '/api/frames/1/file.jpg' },
        { id: 2, timestamp: 1, url: 'https://cdn/a.jpg' },
      ).map((frame) => frame.media.src),
    ).toEqual(['https://cloud.test/api/frames/1/file.jpg', 'https://cdn/a.jpg'])
  })

  it('leaves a relative url alone where the build names no SahajCloud', () => {
    vi.stubEnv('PUBLIC__SAHAJCLOUD_URL', '')

    expect(framesOf({ id: 1, timestamp: 0, url: '/api/frames/1/file.jpg' })[0].media.src).toBe(
      '/api/frames/1/file.jpg',
    )
  })
})

describe('toMeditationData', () => {
  it('answers the fields every surface reads', () => {
    expect(
      toMeditationData(
        makeMeditation({
          title: 'Meditation for Anahat',
          url: 'https://cloud.test/audio.mp3',
          duration: 1117,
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
      durationSeconds: 1117,
      frames: [{ timestamp: 0, media: { type: 'image', src: 'https://cdn/a.jpg' } }],
    })
  })

  it('answers a null title for a blank one, and never the internal label', () => {
    expect(toMeditationData(makeMeditation({ title: '' })).title).toBeNull()
    expect(toMeditationData(makeMeditation({ title: null })).title).toBeNull()
    expect(toMeditationData(makeMeditation({})).title).toBeNull()
  })

  it('answers a null thumbnail for a missing or unpublished one', () => {
    expect(toMeditationData(makeMeditation({})).thumbnail).toBeNull()
    expect(toMeditationData(makeMeditation({ thumbnail: 9 })).thumbnail).toBeNull()
  })

  it('answers a null duration where SahajCloud has not measured one', () => {
    expect(toMeditationData(makeMeditation({ duration: 0 })).durationSeconds).toBeNull()
    expect(toMeditationData(makeMeditation({ duration: null })).durationSeconds).toBeNull()
  })

  it('answers a null audio url for a meditation with no recording', () => {
    expect(toMeditationData(makeMeditation({ url: null })).audioUrl).toBeNull()
  })

  it('falls back to the thumbnail as the only frame, and never over real frames', () => {
    const withThumbnail = { thumbnail: THUMBNAIL as Meditation['thumbnail'] }

    expect(toMeditationData(makeMeditation(withThumbnail)).frames).toEqual([
      { timestamp: 0, media: { type: 'image', src: THUMBNAIL.url } },
    ])
    expect(
      toMeditationData(
        makeMeditation({
          ...withThumbnail,
          frames: [{ id: 1, timestamp: 4, url: 'https://cdn/a.jpg' }],
        }),
      ).frames,
    ).toEqual([{ timestamp: 4, media: { type: 'image', src: 'https://cdn/a.jpg' } }])
  })

  it('answers no frames where there is neither a frame nor a thumbnail', () => {
    expect(toMeditationData(makeMeditation({})).frames).toEqual([])
  })
})
