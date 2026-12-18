/**
 * Pure helpers for the RichText renderer. Kept free of JSX so they can be unit
 * tested directly and reused by the Lexical → React converters.
 */

import { isPopulated } from '@/lib/content/payload-relationships'
import { slugify } from '@/lib/urls/slugify'

/** One Lexical node, as far as text extraction cares. */
interface TextualNode {
  type?: unknown
  text?: unknown
  children?: unknown
}

/**
 * The plain text of a list of Lexical nodes, as `getTextContent()` reads it: a
 * line break is `\n`, so SahajCloud's stored entry text slugifies the same way.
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
      if (node.type === 'linebreak') {
        return '\n'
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
 * The id of the `occurrence`th heading (from 0) that slugifies to `slug`. `slugify`
 * folds non-letter runs into one hyphen, so no slug holds `--` and a suffix is unique.
 */
function anchorFor(slug: string, occurrence: number): string {
  return occurrence === 0 ? slug : `${slug}--${occurrence + 1}`
}

/**
 * A heading's anchor id: its slug, with `--2`, `--3` on each later heading that slugifies alike.
 *
 * ⚠ Cross-repo contract: the suffix is SahajCloud's stored `occurrence` plus one, counted
 * over top-level headings in order (`stampOccurrences`, sydevs/SahajCloud#1207). Change both together.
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
 * so it takes the lowest occurrence of its slug no other entry claims, in entry order: right
 * unless the editor left an alike heading out of the list.
 */
export function tocAnchorIds(entries: readonly TocEntry[]): string[] {
  const hasOrdinal = (entry: TocEntry): entry is TocEntry & { occurrence: number } =>
    typeof entry.occurrence === 'number' && entry.occurrence >= 0
  const taken = new Map<string, Set<number>>()

  for (const entry of entries) {
    const slug = slugify(entry.text ?? '')

    if (slug && hasOrdinal(entry)) {
      taken.set(slug, (taken.get(slug) ?? new Set()).add(entry.occurrence))
    }
  }

  return entries.map((entry) => {
    const slug = slugify(entry.text ?? '')

    if (!slug) {
      return ''
    }
    if (hasOrdinal(entry)) {
      return anchorFor(slug, entry.occurrence)
    }

    const used = taken.get(slug) ?? new Set<number>()
    let occurrence = 0

    while (used.has(occurrence)) {
      occurrence++
    }
    taken.set(slug, used.add(occurrence))

    return anchorFor(slug, occurrence)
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
