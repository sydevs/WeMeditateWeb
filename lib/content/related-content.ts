/**
 * Maps the shaped related-content endpoint cards (SahajCloud #523) to the `ResolvedCardItem` grid
 * shape `RelatedContent` and `ContentGrid` render. These take the endpoints' wire shapes rather
 * than a collection record, and the schemas in [responses.ts](responses.ts) have already dropped
 * any row missing a field a card renders, so this only translates shape.
 *
 * Both card types use `aspectRatio: 'video'`: meditation thumbnails are about 16:9, and lecture
 * thumbnails are YouTube `mqdefault`, exactly 16:9.
 */

import type { RelatedLectureCard, RelatedMeditationCard } from './responses'
import type { ResolvedCardItem } from './blocks'
import { documentHref } from '@/lib/urls/document-routes'

/**
 * Grid cards for the documents a `related-*` endpoint ranked.
 *
 * Both endpoints answer a bare id, so only `documentHref` knows where that id lives, and a
 * collection it cannot route drops the card rather than render a dead link.
 *
 * The minutes badge is rounded and omitted below one minute: a "0 min" badge is meaningless, and
 * both endpoints answer 0 for a length nobody measured.
 */
export function relatedCards(
  collection: 'meditations' | 'lectures',
  cards: (RelatedMeditationCard | RelatedLectureCard)[],
): ResolvedCardItem[] {
  return cards.flatMap((card) => {
    const href = documentHref(collection, card.id)
    const minutes = Math.round(card.durationSeconds / 60)

    return href
      ? [
          {
            id: card.id,
            title: card.title,
            href,
            thumbnailSrc: card.thumbnailUrl,
            thumbnailAlt: card.title,
            aspectRatio: 'video' as const,
            playButton: true,
            durationMinutes: minutes >= 1 ? minutes : undefined,
          },
        ]
      : []
  })
}
