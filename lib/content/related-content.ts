/**
 * Maps the shaped related-content endpoint cards (SahajCloud #523) to the `ResolvedCardItem` grid
 * shape `RelatedContent` and `ContentGrid` render. These take the endpoints' wire shapes rather
 * than a collection record, and the schemas in [responses.ts](responses.ts) have already dropped
 * any row missing a field a card renders, so these mappers only translate shape.
 *
 * Both card types use `aspectRatio: 'video'`: meditation thumbnails are about 16:9, and lecture
 * thumbnails are YouTube `mqdefault`, exactly 16:9.
 */

import type { RelatedMeditationCard, RelatedLectureCard } from './responses'
import type { ResolvedCardItem } from './blocks'
import { documentHref } from '@/lib/urls/document-routes'

/** Minutes badge from a length in seconds: rounded, omitted below 1 minute (a
 * "0 min" badge is meaningless). */
function minutesFromSeconds(seconds: number): number | undefined {
  const minutes = seconds > 0 ? Math.round(seconds / 60) : 0

  return minutes >= 1 ? minutes : undefined
}

/**
 * A card for one related document, or nothing where its collection can build no link.
 *
 * The endpoints answer a bare id, so only `documentHref` knows where that id lives.
 */
function relatedCard(
  collection: 'meditations' | 'lectures',
  card: { id: number; title: string; thumbnailUrl: string },
  durationMinutes: number | undefined,
): ResolvedCardItem[] {
  const href = documentHref(collection, card.id)

  if (!href) {
    return []
  }

  return [
    {
      id: card.id,
      title: card.title,
      href,
      thumbnailSrc: card.thumbnailUrl,
      thumbnailAlt: card.title,
      aspectRatio: 'video',
      playButton: true,
      durationMinutes,
    },
  ]
}

/** Map related meditations (from a lecture) to grid cards linking to the full
 * meditation route. */
export function relatedMeditationsToCards(cards: RelatedMeditationCard[]): ResolvedCardItem[] {
  return cards.flatMap((card) =>
    relatedCard('meditations', card, card.durationMinutes >= 1 ? card.durationMinutes : undefined),
  )
}

/** Map related lectures (from a meditation) to grid cards linking to the full
 * lecture route. `durationSeconds` is the playable clip/lecture length. */
export function relatedLecturesToCards(cards: RelatedLectureCard[]): ResolvedCardItem[] {
  return cards.flatMap((card) =>
    relatedCard('lectures', card, minutesFromSeconds(card.durationSeconds)),
  )
}
