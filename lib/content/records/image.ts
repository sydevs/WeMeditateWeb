/** What an Image record gives a component: its URL, words and geometry. */

import type { Image } from '@/types/payload/payload-types'
import { nearestAspectRatio, type AspectRatio } from '@/lib/media/cloudflare-images'
import { isPopulated, type Relation } from '@/lib/content/payload-relationships'

/** The fields {@link populatedImage} reads. Only a page read asks for `credit`. */
export type ImageFields = Pick<Image, 'url' | 'alt' | 'width' | 'height' | 'credit'>

/** A populated image resolved to the fields the `Image` atom needs. */
export interface PopulatedImage {
  url: string
  alt: string
  width?: number
  height?: number
  /** Nearest configured Cloudflare aspect ratio for the intrinsic dimensions. */
  aspectRatio: AspectRatio
  /**
   * The image's attribution, trimmed, present only when a read selected it
   * and an editor typed one. SahajCloud stores an unset credit as `""` on
   * most images, and a typed one can carry trailing space.
   */
  credit?: string
}

/** Resolves an upload or relationship ref to image fields, or `null` if unpopulated. */
export function populatedImage(ref: Relation<ImageFields> | undefined): PopulatedImage | null {
  if (!isPopulated(ref) || !ref.url) {
    return null
  }

  return {
    url: ref.url,
    alt: ref.alt ?? '',
    width: ref.width ?? undefined,
    height: ref.height ?? undefined,
    aspectRatio: nearestAspectRatio(ref.width, ref.height),
    credit: ref.credit?.trim() || undefined,
  }
}

/** A populated image's URL alone, or undefined if unpopulated. */
export function populatedImageUrl(
  ref: Relation<Pick<ImageFields, 'url'>> | undefined,
): string | undefined {
  return isPopulated(ref) ? ref.url || undefined : undefined
}
