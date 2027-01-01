import { describe, it, expect } from 'vitest'
import { populatedImage } from './image'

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
