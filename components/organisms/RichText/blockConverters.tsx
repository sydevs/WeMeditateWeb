/**
 * Lexical → React converters for the custom Page blocks embedded in `pages.content`, wired into
 * RichText's converter map under `blocks` and keyed by each block's `blockType` slug.
 *
 * The current design was removed ahead of a redesign (#404) and its block components with it.
 * What stays is the one block whose data the server resolves (`server/content-index.ts`), drawn
 * as a plain list so that reading keeps being exercised on real pages, and the table of contents,
 * whose links must match the heading ids. Every other block type has no entry and renders nothing.
 * The field helpers are still in `lib/content/blocks.ts`.
 */

import type { JSXConverters } from '@payloadcms/richtext-lexical/react'
import { Music } from 'lucide-react'
import { Link } from '@/components/atoms'
import { TableOfContents } from '@/components/molecules'
import type { Track } from '@/lib/media/audio'
import { MusicLibrary, type MusicFilter } from '@/components/organisms/MusicLibrary'
import type { ContentIndexBlockFields } from '@/lib/content/blocks'
import { ALL_TIMES_OF_DAY } from '@/lib/content/time-of-day'
import type { TableOfContentsBlock } from '@/types/payload/payload-types'
import { tocLinks } from './lexical-helpers'

/** The block-converter map shape expected by `@payloadcms/richtext-lexical`. */
export type BlockConverters = NonNullable<JSXConverters['blocks']>

/**
 * Build MusicLibrary filters from the unique song-tag slugs across the tracks.
 * SongTag carries no icon, so every filter uses a single music glyph (the
 * shared MusicLibrary and Playlist API takes an icon per filter).
 */
function songMusicFilters(tracks: Track[]): MusicFilter[] {
  const seen = new Set<string>()
  const filters: MusicFilter[] = []

  for (const track of tracks) {
    for (const tag of track.tags ?? []) {
      if (!seen.has(tag.id)) {
        seen.add(tag.id)
        filters.push({ id: tag.id, label: tag.label, icon: Music })
      }
    }
  }

  return filters
}

export const blockConverters: BlockConverters = {
  // The live list resolved server-side in `+data` (server/content-index.ts), dispatched by
  // content type: `songs` to MusicLibrary, which plays them and filters by its own tags, and
  // every other type to a plain list of links. An empty list renders nothing.
  'content-index': ({ node }) => {
    const fields = node.fields as unknown as ContentIndexBlockFields

    if (fields.type === 'songs') {
      const tracks = fields.resolvedTracks ?? []

      if (tracks.length === 0) {
        return null
      }

      return <MusicLibrary filters={songMusicFilters(tracks)} tracks={tracks} />
    }

    // A mood sits at the meditation for the visitor's hour, or at its earliest slot where that
    // hour has none. One with no slot at all is dropped rather than rendered inert: words
    // inviting a click that goes nowhere are worse than no element.
    const entries =
      fields.type === 'user-choices'
        ? (fields.resolvedMoods ?? []).flatMap(({ id, title, slots }) => {
            const href =
              (fields.resolvedSlot && slots[fields.resolvedSlot]) ??
              ALL_TIMES_OF_DAY.map((key) => slots[key]).find((earliest) => earliest !== undefined)

            return href === undefined ? [] : [{ id, title, href }]
          })
        : (fields.resolvedItems ?? [])

    if (entries.length === 0) {
      return null
    }

    return (
      <ul role="list">
        {entries.map((entry) => (
          <li key={entry.id}>
            <Link href={entry.href} variant="unstyled">
              {entry.title}
            </Link>
          </li>
        ))}
      </ul>
    )
  },
  // table-of-contents → plain links to the page's headings, each to the id the heading converter
  // gives its heading (`tocLinks`), so alike headings stay apart.
  'table-of-contents': ({ node }) => {
    const fields = node.fields as unknown as TableOfContentsBlock

    return (
      <TableOfContents
        entries={tocLinks(fields.headings ?? [])}
        title={fields.title ?? undefined}
      />
    )
  },
}
