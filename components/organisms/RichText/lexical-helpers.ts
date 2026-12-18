/**
 * Pure helpers for the RichText renderer. Kept free of JSX so they can be unit
 * tested directly and reused by the Lexical → React converters.
 */

import { isPopulated } from '@/lib/content/payload-relationships'
import { slugify } from '@/lib/urls/slugify'

/** One Lexical node, as far as text extraction and heading numbering care. */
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

/** The anchor slug of a heading node, or `''` for a node that is not one. */
function headingSlug(node: unknown): string {
  return isPopulated<TextualNode>(node) && node.type === 'heading'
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

  // shortcut: a heading outside the root (a block's own editor, or a second `<RichText>` on the
  // page) is not numbered, so it can share an id with a top-level one. Upgrade when an editor reports it.
  const siblings =
    isPopulated<TextualNode>(parent) && parent.type === 'root' && Array.isArray(parent.children)
      ? parent.children
      : []
  const occurrence = siblings.slice(0, childIndex).filter((s) => headingSlug(s) === slug).length

  return anchorFor(slug, occurrence)
}

/** One stored table-of-contents entry, as far as resolving its anchor goes. */
interface TocEntry {
  text?: string | null
  occurrence?: number | null
}

/**
 * The links a stored table of contents draws, each to the id of its own heading. An entry with no
 * anchor in its text is left out. One carrying its `occurrence` takes that heading's id; one stored
 * without it takes the lowest occurrence of its slug that no other entry claims, so the two never
 * resolve to the same heading.
 *
 * shortcut: an entry without an `occurrence` is placed by order among the entries, wrong when an
 * alike heading was left out of the list. Upgrade once every stored list carries its occurrences.
 */
export function tocLinks(entries: readonly TocEntry[]): { id: string; text: string }[] {
  const slugs = entries.map((entry) => slugify(entry.text ?? ''))
  const stored = entries.map((entry, i) =>
    slugs[i] &&
    typeof entry.occurrence === 'number' &&
    Number.isInteger(entry.occurrence) &&
    entry.occurrence >= 0
      ? anchorFor(slugs[i], entry.occurrence)
      : '',
  )
  const claimed = new Set(stored)

  return entries.flatMap((entry, i) => {
    let id = stored[i]

    if (!id && slugs[i]) {
      let occurrence = 0

      while (claimed.has(anchorFor(slugs[i], occurrence))) {
        occurrence++
      }
      id = anchorFor(slugs[i], occurrence)
      claimed.add(id)
    }

    return id ? [{ id, text: entry.text ?? '' }] : []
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
