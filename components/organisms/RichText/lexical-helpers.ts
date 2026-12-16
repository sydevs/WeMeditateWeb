/**
 * Pure helpers for the RichText renderer. Kept free of JSX so they can be unit
 * tested directly and reused by the Lexical → React converters.
 */

import { isPopulated } from '@/lib/content/payload-relationships'
import { slugify } from '@/lib/urls/slugify'

/** One Lexical node, as far as text extraction cares. */
interface TextualNode {
  text?: unknown
  children?: unknown
}

/**
 * The plain text of a list of Lexical nodes, concatenated.
 *
 * The heading converter builds an anchor id from one block's leaves and never
 * receives the raw text, so nothing is inserted between them.
 */
function getNodeText(nodes: unknown): string {
  if (!Array.isArray(nodes)) {
    return ''
  }

  return nodes
    .map((node) => {
      if (!isPopulated<TextualNode>(node)) {
        return ''
      }
      if (typeof node.text === 'string') {
        return node.text
      }

      return getNodeText(node.children)
    })
    .join('')
}

/** One top-level node, as far as heading numbering cares. */
interface MaybeHeadingNode {
  type?: unknown
  children?: unknown
}

/** The anchor slug of a heading node, or `''` for a node that is not one. */
function headingSlug(node: unknown): string {
  return isPopulated<MaybeHeadingNode>(node) && node.type === 'heading'
    ? slugify(getNodeText(node.children))
    : ''
}

/**
 * A heading's anchor id: its slugified text, with `-2`, `-3` appended to each
 * later heading that slugifies the same way. Two alike headings otherwise share
 * one id, and a browser jumps to the first of them.
 *
 * ⚠ Cross-repo contract: the suffix is SahajCloud's stored `occurrence` plus
 * one, counted the same way — over the document's top-level headings, in order
 * (`stampOccurrences`, sydevs/SahajCloud#1207). Change both together, or a
 * stored table-of-contents entry resolves to the wrong heading.
 */
export function headingAnchorId(node: unknown, parent: unknown, childIndex: number): string {
  const slug = headingSlug(node)

  if (!slug) {
    return ''
  }

  const siblings =
    isPopulated<MaybeHeadingNode>(parent) && parent.type === 'root' ? parent.children : null
  let occurrence = 0

  if (Array.isArray(siblings)) {
    for (let i = 0; i < childIndex; i++) {
      if (headingSlug(siblings[i]) === slug) {
        occurrence++
      }
    }
  }

  // shortcut: a heading whose own words slugify to `<slug>-2` still collides with
  // the second heading of `<slug>`. Upgrade when an editor reports it — the id
  // would then have to avoid every other heading's slug, and `stampOccurrences`
  // upstream would have to agree.
  return occurrence === 0 ? slug : `${slug}-${occurrence + 1}`
}

/**
 * Best-effort human label for an inline relationship target. Returns null for
 * bare ids (unpopulated) so the converter can degrade instead of linking "[12]".
 */
export function relationshipLabel(value: unknown): string | null {
  if (!isPopulated(value)) {
    return null
  }
  for (const candidate of [value.title, value.name, value.slug]) {
    if (typeof candidate === 'string' && candidate.length > 0) {
      return candidate
    }
  }

  return null
}
