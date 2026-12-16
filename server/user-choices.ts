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
import { ALL_TIMES_OF_DAY, type TimeOfDay } from '@/lib/time-of-day'
import { documentHref, refId, type RelationValue } from '@/lib/urls/document-routes'
import { cssUrl } from '@/lib/urls/urls'
import { warnOnce } from './error-utils'
import { getPublishedMeditations } from './sahajcloud'

const WARN_SOURCE = 'resolveUserChoices'

/**
 * The choice field holding each slot's meditation.
 *
 * `keyof UserChoice` is what fails the build on an upstream rename: a field name that no longer
 * exists reads as "no meditation for this slot" and drops the entry with nothing to show why.
 */
export const SLOT_FIELDS = {
  morning: 'morningMeditation',
  afternoon: 'afternoonMeditation',
  evening: 'eveningMeditation',
} as const satisfies Record<TimeOfDay, keyof UserChoice>

/**
 * A colour a consumer may paint. The editor's field is free text upstream, and a non-hex value
 * would reach `background-color` unparsed.
 */
const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i

/** A mood, and the slot meditations it names, before they are known to exist. */
type MoodCandidate = Omit<ResolvedMood, 'slots'> & {
  refs: Partial<Record<TimeOfDay, string>>
}

/**
 * Logs a data gap and reports it once per isolate. `warnOnce` bounds the volume, never the level
 * (`error-utils.ts`), so every occurrence is still logged.
 */
function reportGap(signature: string, message: string, extra: Record<string, unknown>): void {
  console.warn(`[${WARN_SOURCE}] ${message}`, extra)
  warnOnce(signature, message, { source: WARN_SOURCE, extra })
}

/** Every slot reference a choice carries, by slot. */
function slotRefs(doc: Record<string, unknown>): Partial<Record<TimeOfDay, string>> {
  const refs: Partial<Record<TimeOfDay, string>> = {}

  for (const slot of ALL_TIMES_OF_DAY) {
    const ref = refId(doc[SLOT_FIELDS[slot]] as RelationValue | null | undefined)

    if (ref !== null && ref !== '') refs[slot] = ref
  }

  return refs
}

/** Every slot meditation the choices name, deduped, for the one read that follows. */
function allSlotIds(docs: Record<string, unknown>[]): string[] {
  return [...new Set(docs.flatMap((doc) => Object.values(slotRefs(doc))))]
}

/**
 * The moods a block offers, each with the meditation it opens per time of day.
 *
 * Takes the block's own already-read choice documents, so the endpoint stays
 * `fetchContentIndexDocs`' business and this owns only the second read. Which choices those are is
 * the editor's: SahajCloud bakes the featured flag and the chosen kinds into the endpoint, so
 * nothing here second-guesses it. A slot whose meditation is unpublished or gone is dropped, and a
 * choice left with no slot at all goes with it. Never a dead link.
 */
export async function moodsFromChoices(docs: Record<string, unknown>[]): Promise<ResolvedMood[]> {
  const candidates = docs.map(toMoodCandidate)
  const published = await getPublishedMeditations(allSlotIds(docs))

  // The read reports its own failure. An empty map here would instead drop every mood and report
  // once per mood, for one outage.
  if (published === null) return []

  return candidates.flatMap(({ refs, ...mood }) => {
    const slots = publishedSlots(mood, refs, published)

    return Object.keys(slots).length === 0 ? [] : [{ ...mood, slots }]
  })
}

/** One candidate per choice, with every slot reference it carries. */
function toMoodCandidate(doc: Record<string, unknown>): MoodCandidate {
  const refs = slotRefs(doc)
  const id = String(doc.id ?? '')
  const title = asText(doc.title)
  const color = asText(doc.color)
  const url = asText(doc.url)
  // A consumer draws the icon inside a CSS `url("…")`, which `cssUrl` gates. A refused one drops
  // the icon and keeps the mood — and is worth reporting, because the one that happens by accident
  // is an upload whose delivery host is unset, which leaves every icon empty with nothing else to
  // show it.
  const iconUrl = url === '' ? null : cssUrl(url)

  if (url !== '' && iconUrl === null) {
    reportGap(`icon:${id}`, 'a mood icon is not a URL a stylesheet can draw', {
      choiceId: id,
      choiceTitle: title,
    })
  }

  // Only a mood carries time-of-day timings upstream, so a goal or a duration naming no
  // meditation is expected. A mood naming none is the editor mistake that empties the whole list,
  // and it must not be the one that reports nothing.
  if (Object.keys(refs).length === 0 && asText(doc.type) === 'mood') {
    reportGap(`no-slot:${id}`, 'a mood names no meditation for any time of day', {
      choiceId: id,
      choiceTitle: title,
    })
  }

  return { id, title, color: HEX_COLOR.test(color) ? color : null, iconUrl, refs }
}

/**
 * The slots whose meditation is published, reported one by one.
 *
 * A dropped slot names the mood and the slot, so an engineer can tell the editor who can close the
 * gap which mood it is.
 */
function publishedSlots(
  mood: Omit<ResolvedMood, 'slots'>,
  refs: Partial<Record<TimeOfDay, string>>,
  published: Map<string, Record<string, unknown>>,
): Partial<Record<TimeOfDay, string>> {
  const slots: Partial<Record<TimeOfDay, string>> = {}

  for (const slot of ALL_TIMES_OF_DAY) {
    const ref = refs[slot]

    if (ref === undefined) continue

    if (!published.has(ref)) {
      reportGap(`meditation:${mood.id}:${slot}`, 'a mood names a meditation nothing can open', {
        choiceId: mood.id,
        choiceTitle: mood.title,
        slot,
        meditationId: ref,
      })
      continue
    }
    const href = documentHref('meditations', { id: ref })

    if (href !== null) slots[slot] = href
  }

  return slots
}

/**
 * The meditations a `meditations` block's chosen choices name, one card each, deduped across the
 * choices and tagged with every choice that names it.
 *
 * A card's name is the meditation's own `title`, never `label`, which is SahajCloud's internal
 * name: a list showing it reads as an editor's note rather than as a meditation. A meditation with
 * no title is dropped instead.
 */
export async function meditationCardsFromChoices(
  docs: Record<string, unknown>[],
): Promise<ResolvedCardItem[]> {
  const published = await getPublishedMeditations(allSlotIds(docs))

  // The read reports its own failure; an empty map would report again per entry.
  if (published === null) return []

  const byId = new Map<string, ResolvedCardItem>()

  for (const choice of docs) {
    const choiceId = choice.id
    const choiceTitle = asText(choice.title)

    if (choiceId == null || choiceTitle.length === 0) continue

    const facet = { id: String(choiceId), label: choiceTitle }

    for (const ref of Object.values(slotRefs(choice))) {
      const existing = byId.get(ref)

      if (existing) {
        // Named by more than one choice. Add the facet, deduped.
        if (!existing.tags?.some((tag) => tag.id === facet.id)) {
          existing.tags = [...(existing.tags ?? []), facet]
        }
        continue
      }
      const doc = published.get(ref)

      if (doc === undefined) {
        reportGap(`unpublished:${ref}`, 'a user choice names a meditation nothing can open', {
          choiceId: facet.id,
          choiceTitle,
          meditationId: ref,
        })
        continue
      }
      if (asText(doc.title).length === 0) {
        reportGap(`untitled:${ref}`, 'a meditation has no public title to list it under', {
          choiceId: facet.id,
          choiceTitle,
          meditationId: ref,
        })
        continue
      }
      const card = contentIndexCard(doc, 'meditations')

      if (card !== null) byId.set(ref, { ...card, tags: [facet] })
    }
  }

  return [...byId.values()]
}
