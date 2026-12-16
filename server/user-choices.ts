/**
 * The second half of a `user-choices` or `meditations` block's resolve. Both list documents of
 * SahajCloud's `user-choices` collection, and both need the meditations those choices name.
 *
 * The choices themselves are read at the page's locale, because their titles are localized. Their
 * meditations are a separate read, by id, at `locale: 'all'` —
 * `server/sahajcloud/meditations.ts` owns it and says why that is the only spelling that answers.
 */

import {
  asText,
  contentIndexCard,
  type ResolvedCardItem,
  type ResolvedMood,
} from '@/lib/content/blocks'
import type { UserChoice } from '@/types/payload/payload-types'
import { ALL_TIMES_OF_DAY, type TimeOfDay } from '@/lib/content/time-of-day'
import { documentHref, refId, type RelationValue } from '@/lib/urls/document-routes'
import { cssUrl } from '@/lib/urls/urls'
import { reportGap } from './error-utils'
import { getPublishedMeditations } from './sahajcloud'

const WARN_SOURCE = 'resolveUserChoices'

/**
 * The choice fields holding each slot's meditation, in the order a slot takes them.
 *
 * ⚠ **Night folds into evening**, as the app's timing model does
 * (`lib/content/time-of-day.ts`): a visitor at 1am gets the evening slot, so a mood that names a
 * night meditation and no evening one offers that night meditation rather than nothing.
 *
 * `keyof UserChoice` is what fails the build on an upstream rename: a field name that no longer
 * exists reads as "no meditation for this slot" and drops the entry with nothing to show why.
 */
export const SLOT_FIELDS = {
  morning: ['morningMeditation'],
  afternoon: ['afternoonMeditation'],
  evening: ['eveningMeditation', 'nightMeditation'],
} as const satisfies Record<TimeOfDay, readonly (keyof UserChoice)[]>

/**
 * A colour a consumer may paint. The editor's field is free text upstream, and a non-hex value
 * would reach `background-color` unparsed.
 */
const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i

/** One choice, with the published meditation document behind each slot it names. */
interface ChoiceSlots {
  doc: Record<string, unknown>
  slots: Partial<Record<TimeOfDay, Record<string, unknown>>>
}

/** Every slot reference a choice carries, by slot. */
function slotRefs(doc: Record<string, unknown>): Partial<Record<TimeOfDay, string>> {
  const refs: Partial<Record<TimeOfDay, string>> = {}

  for (const slot of ALL_TIMES_OF_DAY) {
    for (const field of SLOT_FIELDS[slot]) {
      const ref = refId(doc[field] as RelationValue | null | undefined)

      if (ref !== null && ref !== '') {
        refs[slot] = ref
        break
      }
    }
  }

  return refs
}

/**
 * Each choice with the meditations its slots open, or `null` where the read failed — which a
 * caller must tell from "nothing published", since an empty answer would drop every entry and
 * report once per entry for one outage.
 *
 * Both block types resolve through here, so the one read, the one drop rule and the one report of
 * a slot nobody can open live in a single place.
 */
async function resolveChoiceSlots(docs: Record<string, unknown>[]): Promise<ChoiceSlots[] | null> {
  const refs = docs.map(slotRefs)
  const published = await getPublishedMeditations([
    ...new Set(refs.flatMap((choiceRefs) => Object.values(choiceRefs))),
  ])

  if (published === null) return null

  return docs.map((doc, index) => {
    const slots: ChoiceSlots['slots'] = {}

    for (const slot of ALL_TIMES_OF_DAY) {
      const ref = refs[index][slot]

      if (ref === undefined) continue

      const meditation = published.get(ref)

      if (meditation === undefined) {
        // Named by the choice, missing from the read: unpublished, trashed or gone. Naming the
        // choice and the slot is what lets an engineer tell the editor which one to fix.
        reportGap(`meditation:${ref}`, 'a user choice names a meditation nothing can open', {
          source: WARN_SOURCE,
          extra: {
            choiceId: doc.id ?? null,
            choiceTitle: asText(doc.title),
            slot,
            meditationId: ref,
          },
        })
        continue
      }
      slots[slot] = meditation
    }

    return { doc, slots }
  })
}

/**
 * The moods a block offers, each with the meditation it opens per time of day.
 *
 * Takes the block's own already-read choice documents, so the endpoint stays
 * `fetchContentIndexDocs`' business and this owns only the second read. Which choices those are is
 * the editor's: SahajCloud bakes the featured flag and the chosen kinds into the endpoint, so
 * nothing here second-guesses it. A choice left with no published slot at all is dropped, so no
 * entry links nowhere.
 */
export async function moodsFromChoices(docs: Record<string, unknown>[]): Promise<ResolvedMood[]> {
  const resolved = await resolveChoiceSlots(docs)

  if (resolved === null) return []

  return resolved.flatMap(({ doc, slots }) => {
    const hrefs: Partial<Record<TimeOfDay, string>> = {}

    for (const slot of ALL_TIMES_OF_DAY) {
      const href = documentHref('meditations', slots[slot] as RelationValue | undefined)

      if (href !== null) hrefs[slot] = href
    }

    const id = String(doc.id ?? '')
    const title = asText(doc.title)

    if (Object.keys(hrefs).length === 0) {
      // Only a mood carries time-of-day timings upstream, so a goal or a duration naming no
      // meditation is expected. A mood naming none is the editor mistake that empties the whole
      // list, and it must not be the one that reports nothing.
      if (asText(doc.type) === 'mood') {
        reportGap(`no-slot:${id}`, 'a mood names no meditation for any time of day', {
          source: WARN_SOURCE,
          extra: { choiceId: id, choiceTitle: title },
        })
      }

      return []
    }
    const color = asText(doc.color)
    const url = asText(doc.url)
    // A consumer draws the icon inside a CSS `url("…")`, which `cssUrl` gates. A refused one drops
    // the icon and keeps the mood — and is worth reporting, because the one that happens by
    // accident is an upload whose delivery host is unset, which leaves every icon empty with
    // nothing else to show it.
    const iconUrl = url === '' ? null : cssUrl(url)

    if (url !== '' && iconUrl === null) {
      reportGap(`icon:${id}`, 'a mood icon is not a URL a stylesheet can draw', {
        source: WARN_SOURCE,
        extra: { choiceId: id, choiceTitle: title },
      })
    }

    return [{ id, title, color: HEX_COLOR.test(color) ? color : null, iconUrl, slots: hrefs }]
  })
}

/**
 * The meditations a `meditations` block's chosen choices name, one card each, deduped across the
 * choices and tagged with every choice that names it.
 *
 * A card's name is the meditation's own `title`, never `label`, which is SahajCloud's internal
 * name: a list showing it reads as an editor's note rather than as a meditation.
 * `contentIndexCard` drops a document with no title, so one carrying only a label is reported here
 * and left out.
 */
export async function meditationCardsFromChoices(
  docs: Record<string, unknown>[],
): Promise<ResolvedCardItem[]> {
  const resolved = await resolveChoiceSlots(docs)

  if (resolved === null) return []

  const byId = new Map<string, ResolvedCardItem>()

  for (const { doc: choice, slots } of resolved) {
    const choiceId = choice.id
    const choiceTitle = asText(choice.title)

    if (choiceId == null || choiceTitle.length === 0) continue

    const facet = { id: String(choiceId), label: choiceTitle }

    for (const meditation of Object.values(slots)) {
      const key = String(meditation.id)
      const existing = byId.get(key)

      if (existing) {
        // Named by more than one choice, or by two slots of one. Add the facet, deduped.
        if (!existing.tags?.some((tag) => tag.id === facet.id)) {
          existing.tags = [...(existing.tags ?? []), facet]
        }
        continue
      }
      const card = contentIndexCard(meditation, 'meditations')

      if (card === null) {
        reportGap(`unlistable:${key}`, 'a meditation has no public title to list it under', {
          source: WARN_SOURCE,
          extra: { choiceId: facet.id, choiceTitle, meditationId: key },
        })
        continue
      }
      byId.set(key, { ...card, tags: [facet] })
    }
  }

  return [...byId.values()]
}
