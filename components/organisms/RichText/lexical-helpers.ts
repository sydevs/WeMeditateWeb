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

/** The id of the `occurrence`th heading (from 0) that slugifies to `slug`. */
function anchorFor(slug: string, occurrence: number): string {
  return occurrence === 0 ? slug : `${slug}--${occurrence + 1}`
}

/**
 * A heading's anchor id: its slugified text, with `--2`, `--3` appended to each
 * later heading that slugifies the same way. Two alike headings otherwise share
 * one id, and a browser jumps to the first of them. `slugify` folds every run
 * of non-letters into one hyphen, so no heading's own slug contains `--` and a
 * suffixed id can never equal another heading's plain slug.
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

  return anchorFor(slug, occurrence)
}

/** One stored table-of-contents entry, as far as resolving its anchor goes. */
interface TocEntry {
  text?: string | null
  occurrence?: number | null
}

/**
 * The heading id each stored table-of-contents entry links to, `''` for an
 * entry whose text has no anchor. An entry carrying its `occurrence` takes the
 * id of that heading directly. One stored before the ordinal existed has none,
 * so it takes the next unused occurrence of its slug, in entry order: right
 * unless the editor left an alike heading out of the list.
 */
export function tocAnchorIds(entries: readonly TocEntry[]): string[] {
  const seen = new Map<string, number>()

  return entries.map((entry) => {
    const slug = slugify(entry.text ?? '')

    if (!slug) {
      return ''
    }

    const next = seen.get(slug) ?? 0

    seen.set(slug, next + 1)

    return anchorFor(
      slug,
      typeof entry.occurrence === 'number' && entry.occurrence >= 0 ? entry.occurrence : next,
    )
  })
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
