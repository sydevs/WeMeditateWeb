import { useState } from 'react'
import { AudioPlayer, MusicFilter, Playlist, Track } from '@/components/molecules'
import { usePlaylistAudioPlayer } from '@/hooks/audio'
import { useT } from '@/hooks/useT'
import { Image, Link } from '@/components/atoms'

export interface MusicLibraryProps {
  /** The songs the library lists and plays; a song's `tags` are what the filters match. */
  tracks: Track[]

  /** The filter buttons above the list, each keeping the songs tagged with its id. */
  filters: MusicFilter[]
}

/**
 * A playlist with its player: the current track's art and the transport
 * controls beside a filterable list, stacked on a narrow screen. Use it for
 * a page of songs; a single guided meditation uses `MeditationPlayer`.
 */
export function MusicLibrary({ tracks, filters }: MusicLibraryProps) {
  const t = useT()
  const [selectedFilter, setSelectedFilter] = useState<string>()
  const [state, controls] = usePlaylistAudioPlayer({ tracks, shuffle: true })

  const handleFilterClick = (filterId: string) =>
    setSelectedFilter(selectedFilter === filterId ? undefined : filterId)

  const currentTrack = state.currentTrack

  return (
    <div className="w-full max-w-7xl mx-auto p-4 sm:p-6">
      {/* Mobile-First: 2-Column Layout (stacks on mobile) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left Column: Current Track Art + Player */}
        <div className="space-y-6 max-w-md mx-auto md:mx-0 p-4">
          {/* Current Track Thumbnail with Overlay */}
          <div className="relative w-full aspect-square rounded-lg overflow-hidden shadow-lg">
            <Image
              alt={currentTrack.title}
              aspectRatio="square"
              className="w-full h-full"
              color="primary"
              // The column is `max-w-md` less its own `p-4`, so the art caps at
              // 416px — but only once the two-column grid is wide enough. A flat
              // 448px would claim that width at `md`, where the column is 316px,
              // and fetch 800 where 400 does.
              sizes="(min-width: 968px) 416px, (min-width: 768px) calc(50vw - 68px), (min-width: 448px) 416px, calc(100vw - 64px)"
              src={currentTrack.thumbnailURL}
            />
            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-linear-to-t from-black/70 via-black/20 to-transparent" />
            {/* Track Info Overlay */}
            <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6">
              <h2 className="text-lg sm:text-xl font-semibold text-white truncate">
                {currentTrack.title}
              </h2>
              <Link
                external
                className="text-sm text-white/90 hover:text-white truncate block mt-1 transition-colors duration-200"
                href={currentTrack.creditURL}
              >
                {currentTrack.credit}
              </Link>
            </div>
          </div>

          {/* Audio Player */}
          <AudioPlayer controls={controls} state={state} />
        </div>

        {/* Right Column: Playlist with Filters */}
        <div className="relative h-full md:max-h-[90vh]">
          {/* Gradient background - extended above, below, and horizontally */}
          <div className="absolute -inset-6 bg-linear-to-r from-teal-100/50 to-transparent pointer-events-none -z-10" />

          <div className="relative h-full p-6 md:pr-10 z-10">
            <Playlist
              className="min-w-xs"
              currentTrackIndex={state.currentTrackIndex}
              filters={filters}
              selectedFilter={selectedFilter}
              title={t('media.general.playlist')}
              tracks={tracks}
              onFilterChange={handleFilterClick}
              onTrackClick={controls.selectTrack}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
