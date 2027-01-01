/** What a Song record gives the music player: one playable {@link Track}. */

import type { Album, Song, SongTag } from '@/types/payload/payload-types'
// Type-only, so the player's own module stays out of what imports this.
import type { Track } from '@/lib/media/audio'
import { isPopulated, type Relation } from '@/lib/content/payload-relationships'
import { populatedImageUrl, type ImageFields } from './image'

/** The album fields a track credits. */
export type AlbumFields = Pick<Album, 'artist' | 'artistUrl'> & {
  artwork: Relation<Pick<ImageFields, 'url'>>
}

/** The tag fields a filter pill shows. */
export type SongTagFields = Pick<SongTag, 'slug' | 'title'>

/** The fields {@link toTrack} reads, which `SONG_INDEX_SELECT` must name. */
export type SongFields = Pick<Song, 'title' | 'url' | 'thumbnailURL' | 'duration'> & {
  album: Relation<AlbumFields>
  tags?: Relation<SongTagFields>[] | null
}

/** The {@link Track} of a Song record, or `null` where it has no playable URL. */
export function toTrack(song: SongFields): Track | null {
  if (!song.url) {
    return null
  }
  const album = isPopulated(song.album) ? song.album : null

  return {
    url: song.url,
    title: song.title,
    credit: album?.artist ?? '',
    creditURL: album?.artistUrl ?? '',
    // The song's own thumbnail where the album has no artwork, or is unpublished.
    thumbnailURL: populatedImageUrl(album?.artwork) ?? song.thumbnailURL ?? '',
    // AudioPlayer derives the playing track's own length from the audio element.
    duration: song.duration ?? 0,
    // A tag with no title falls back to its slug rather than to title-casing, so a SahajCloud gap
    // is visible instead of silently rendering English.
    tags: (song.tags ?? [])
      .filter((tag) => isPopulated(tag))
      .map(({ slug, title }) => ({ id: slug, label: title || slug })),
  }
}
