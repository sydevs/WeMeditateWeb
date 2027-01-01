/**
 * The images a page's body references but cannot draw.
 *
 * An unpublished, trashed or deleted image comes back from a page read as a
 * bare id. The `upload` and `image-gallery` converters drop such a reference
 * rather than draw an empty box, so without this the gap is invisible to the
 * editor who could fix it (server/AGENTS.md).
 */

import { populatedImage, type ImageFields } from '@/lib/content/records/image'
import { isPopulated, type Relation } from '@/lib/content/payload-relationships'
import { refId } from '@/lib/urls/document-routes'
import { warnOnce } from './error-utils'

/** One image reference the renderers drop. */
export interface DroppedImage {
  /** The Lexical node that holds the reference. */
  node: 'upload' | 'image-gallery'
  /**
   * The referenced image's id, where the read still names one. A deleted
   * image comes back as `null` at depth, so a page can name only the gap.
   */
  id: string | null
}

/** A Lexical node, as far as finding image references cares. */
interface ContentNode {
  type?: unknown
  relationTo?: unknown
  value?: unknown
  fields?: { blockType?: unknown; items?: unknown }
  children?: unknown
}

/**
 * Every image reference in a page's `content` that `populatedImage` rejects —
 * the same test both converters apply, so what this reports is exactly what
 * the page leaves out.
 */
export function droppedImages(content: unknown): DroppedImage[] {
  const dropped: DroppedImage[] = []

  const visit = (node: unknown): void => {
    if (!isPopulated<ContentNode>(node)) {
      return
    }
    if (
      node.type === 'upload' &&
      node.relationTo === 'images' &&
      !populatedImage(node.value as Relation<ImageFields>)
    ) {
      dropped.push({ node: 'upload', id: refId(node.value) })
    }
    if (node.type === 'block' && node.fields?.blockType === 'image-gallery') {
      const items = Array.isArray(node.fields.items) ? node.fields.items : []

      for (const item of items) {
        if (!populatedImage(item)) {
          dropped.push({ node: 'image-gallery', id: refId(item) })
        }
      }
    }
    if (Array.isArray(node.children)) {
      node.children.forEach(visit)
    }
  }

  visit(isPopulated<{ root?: unknown }>(content) ? content.root : undefined)

  return dropped
}

/**
 * Logs every image a page drops, on every render, and sends a Sentry warning
 * once per distinct gap (page, locale and dropped refs) per isolate.
 */
export function reportDroppedImages(
  page: { slug?: string | null; content?: unknown },
  locale: string,
): void {
  const dropped = droppedImages(page.content)

  if (dropped.length === 0) {
    return
  }
  const refs = dropped.map(({ node, id }) => `${node}:${id ?? 'missing'}`).join(',')

  // Keyed per locale: a page's content is localized, so each locale's dangling
  // reference is its own fix, and a deleted image reads as `missing` in all.
  warnOnce(
    `${page.slug}|${locale}|${refs}`,
    'Page content references unpublished or unresolved images',
    { source: 'getPageBySlug', extra: { slug: page.slug, dropped, locale } },
  )
}
