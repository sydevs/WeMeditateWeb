import { Mic, Music, Volume2 } from 'lucide-react'

import type { MusicFilter } from '@/components/molecules'
import type { Track } from '@/lib/media/audio'

const SONGS = [
  ['Raga Malkauns', 'Koushik Aithal', 196, 'Strings'],
  ['Persian Vibes', 'Rishi Nair', 242, 'Wind'],
  ['Peaceful Chants', 'Sarah Chen', 318, 'Vocal'],
  // Keeps the no-duration row visible beside real lengths.
  ['Unmeasured Drone', 'Meera Joshi', 0, 'Strings'],
  ['Morning Melody', 'David Martinez', 281, 'Strings'],
  ['Flute Meditation', 'Anna Schmidt', 224, 'Wind'],
  ['Om Chanting', 'Rajesh Kumar', 267, 'Vocal'],
  ['Bamboo Wind', 'Li Wei', 193, 'Wind'],
  ['String Symphony', 'Elena Popov', 305, 'Strings'],
  ['Sacred Mantras', 'Priya Sharma', 289, 'Vocal'],
] as const

/** Audio no browser can decode, for the story of a player whose track does not load. */
export const BROKEN_AUDIO_URL = 'data:audio/mpeg;base64,AAAA'

/** The songs every audio story plays, one real mp3 each. */
export const sampleTracks: Track[] = SONGS.map(([title, credit, duration, tag], index) => ({
  url: `https://www.soundhelix.com/examples/mp3/SoundHelix-Song-${index + 1}.mp3`,
  title,
  credit,
  creditURL: '#',
  thumbnailURL: `https://picsum.photos/seed/track${index + 1}/800/800`,
  duration,
  tags: [{ id: tag.toLowerCase(), label: tag }],
}))

/** One filter for each tag the sample songs carry. */
export const sampleFilters: MusicFilter[] = [
  { id: 'strings', label: 'Strings', icon: Music },
  { id: 'vocal', label: 'Vocal', icon: Mic },
  { id: 'wind', label: 'Wind', icon: Volume2 },
]
