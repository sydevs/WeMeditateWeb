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
import type { TableOfContentsBlock } from '@/types/payload/payload-types'
import { tocAnchorIds } from './lexical-helpers'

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
  // pages, lectures and meditations to a plain list of links. An empty list renders nothing.
  'content-index': ({ node }) => {
    const fields = node.fields as unknown as ContentIndexBlockFields

    if (fields.type === 'songs') {
      const tracks = fields.resolvedTracks ?? []

      if (tracks.length === 0) {
        return null
      }

      return <MusicLibrary filters={songMusicFilters(tracks)} tracks={tracks} />
    }

    const items = fields.resolvedItems ?? []

    if (items.length === 0) {
      return null
    }

    return (
      <ul role="list">
        {items.map((item) => (
          <li key={item.id}>
            <Link href={item.href} variant="unstyled">
              {item.title}
            </Link>
          </li>
        ))}
      </ul>
    )
  },
  // table-of-contents → plain links to the page's headings. Each stored entry resolves to the
  // id the heading converter gives its heading (`tocAnchorIds`), so alike headings stay apart.
  'table-of-contents': ({ node }) => {
    const fields = node.fields as unknown as TableOfContentsBlock
    const headings = fields.headings ?? []
    const ids = tocAnchorIds(headings)
    const entries = headings.flatMap((heading, i) =>
      ids[i] ? [{ id: ids[i], text: heading.text }] : [],
    )

    return <TableOfContents entries={entries} title={fields.title ?? undefined} />
  },
}
