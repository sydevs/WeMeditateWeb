/**
 * The second read behind a `meditations` or `user-choices` block. Both list documents of
 * SahajCloud's `user-choices` collection, and both need the meditations those choices name.
 *
 * The choices are read at the page's locale, because their titles are localized. Their
 * meditations are read by id at `locale: 'all'`: `server/sahajcloud/meditations.ts` says why.
 */

import {
  asText,
  contentIndexCard,
  type ResolvedCardItem,
  type ResolvedChoice,
} from '@/lib/content/blocks'
import type { UserChoice } from '@/types/payload/payload-types'
import { ALL_TIMES_OF_DAY, type TimeOfDay } from '@/lib/content/time-of-day'
import { documentHref, refId, type RelationValue } from '@/lib/urls/document-routes'
import { warnOnce } from './error-utils'
import { getMeditationsByIds } from './sahajcloud'

const WARN_SOURCE = 'resolveUserChoices'

/**
 * The choice field holding the meditation for each time of day. `keyof UserChoice` fails the build
 * on an upstream rename, which would otherwise read as "no meditation at this time of day".
 *
 * SahajCloud also has a `nightMeditation`, which the site does not read: night hours count as
 * evening (`lib/content/time-of-day.ts`).
 */
export const SLOT_FIELDS = {
  morning: 'morningMeditation',
  afternoon: 'afternoonMeditation',
  evening: 'eveningMeditation',
} as const satisfies Record<TimeOfDay, keyof UserChoice>

/** A choice a list may show, with the published meditation for each time of day it has one for. */
interface ChoiceMeditations {
  doc: Record<string, unknown>
  id: string
  title: string
  meditations: Partial<Record<TimeOfDay, Record<string, unknown>>>
}

/**
 * The choices a list may show: those with a title and at least one published meditation.
 *
 * Both block types resolve through here, so this is the one place a choice is dropped and
 * reported. A failed read has already reported itself and answers `[]`, so one outage is not also
 * a warning per choice.
 */
async function readChoiceMeditations(
  docs: Record<string, unknown>[],
): Promise<ChoiceMeditations[]> {
  const refs = docs.map((doc) =>
    ALL_TIMES_OF_DAY.flatMap((slot) => {
      const meditationId = refId(doc[SLOT_FIELDS[slot]] as RelationValue | null | undefined)

      return meditationId === null ? [] : [{ slot, meditationId }]
    }),
  )
  const published = await getMeditationsByIds([
    ...new Set(refs.flat().map(({ meditationId }) => meditationId)),
  ])

  if (published === null) return []

  return docs.flatMap((doc, index) => {
    const id = String(doc.id)
    const title = asText(doc.title)
    const meditations: ChoiceMeditations['meditations'] = {}
    const unpublished: Partial<Record<TimeOfDay, string>> = {}

    for (const { slot, meditationId } of refs[index]) {
      const meditation = published.get(meditationId)

      if (meditation) meditations[slot] = meditation
      else unpublished[slot] = meditationId
    }

    const isListed = title !== '' && Object.keys(meditations).length > 0

    if (!isListed || Object.keys(unpublished).length > 0) {
      // The unpublished ids are in the signature because a choice's meditations are localized, so
      // its gap in one language is not its gap in another.
      warnOnce(
        [id, ...Object.values(unpublished)].join(' '),
        'User choice is missing a title or a published meditation',
        {
          source: WARN_SOURCE,
          extra: { choiceId: id, choiceTitle: title, unpublished },
        },
      )
    }

    return isListed ? [{ doc, id, title, meditations }] : []
  })
}

/** The choices a `user-choices` block lists, each with its meditation link per time of day. */
export async function resolveChoices(docs: Record<string, unknown>[]): Promise<ResolvedChoice[]> {
  const choices = await readChoiceMeditations(docs)

  return choices.map(({ doc, id, title, meditations }) => {
    const slots: ResolvedChoice['slots'] = {}

    for (const slot of ALL_TIMES_OF_DAY) {
      const href = documentHref('meditations', meditations[slot] as RelationValue | undefined)

      if (href !== null) slots[slot] = href
    }

    return {
      id,
      title,
      color: asText(doc.color) || null,
      iconUrl: asText(doc.url) || null,
      slots,
    }
  })
}

/**
 * The cards a `meditations` block lists: one per meditation its choices name, tagged with every
 * choice that names it.
 */
export async function resolveMeditationCards(
  docs: Record<string, unknown>[],
): Promise<ResolvedCardItem[]> {
  const cards = new Map<string, ResolvedCardItem>()

  for (const { id, title, meditations } of await readChoiceMeditations(docs)) {
    // A Set, because one choice may name the same meditation at two times of day.
    for (const meditation of new Set(Object.values(meditations))) {
      const meditationId = String(meditation.id)
      const card = cards.get(meditationId) ?? contentIndexCard(meditation, 'meditations')

      if (card === null) {
        warnOnce(meditationId, 'Meditation has no public title, so it is not listed', {
          source: WARN_SOURCE,
          extra: { meditationId, choiceId: id, choiceTitle: title },
        })
        continue
      }
      cards.set(meditationId, { ...card, tags: [...(card.tags ?? []), { id, label: title }] })
    }
  }

  return [...cards.values()]
}
