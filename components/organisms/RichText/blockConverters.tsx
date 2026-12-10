/**
 * Lexical → React converters for the custom Page blocks embedded in
 * `pages.content`. These converters wire into RichText's converter map under
 * the `blocks` key, keyed by each block's `blockType` slug.
 *
 * The current design was removed ahead of a redesign (#404), and its block
 * components went with it. What stays is the one block whose data the server
 * resolves (`server/content-index.ts`), drawn as a plain list, so that reading
 * keeps being exercised on real pages. Every other block type has no entry
 * here and renders nothing, through RichText's `unknown` converter. The
 * redesign adds an entry per block as it draws each one; the helpers that
 * shape their fields are still in `lib/content/blocks.ts`.
 */

import type { JSXConverters } from '@payloadcms/richtext-lexical/react'
import { MusicalNoteIcon } from '@heroicons/react/24/outline'
import { Link } from '@/components/atoms/Link'
import type { Track } from '@/lib/media/audio'
import { MusicLibrary, type MusicFilter } from '@/components/organisms/MusicLibrary'
import type { ContentIndexBlockFields } from '@/lib/content/blocks'

/** The block-converter map shape expected by `@payloadcms/richtext-lexical`. */
export type BlockConverters = NonNullable<JSXConverters['blocks']>

/**
 * Build MusicLibrary filters from the unique song-tag slugs across the tracks.
 * SongTag carries no icon, so every filter uses a single music glyph (the
 * shared MusicLibrary and Playlist API takes a Heroicon per filter).
 */
function songMusicFilters(tracks: Track[]): MusicFilter[] {
  const seen = new Set<string>()
  const filters: MusicFilter[] = []

  for (const track of tracks) {
    for (const tag of track.tags ?? []) {
      if (!seen.has(tag.id)) {
        seen.add(tag.id)
        filters.push({ id: tag.id, label: tag.label, icon: MusicalNoteIcon })
      }
    }
  }

  return filters
}

export const blockConverters: BlockConverters = {
  // content-index → the live list resolved server-side in `+data` (see
  // server/content-index.ts), dispatched by content type:
  //   songs                        → MusicLibrary (playback and its own tag filtering)
  //   pages, lectures, meditations → a plain list of links
  // An empty list renders nothing.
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
      <ul>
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
}
