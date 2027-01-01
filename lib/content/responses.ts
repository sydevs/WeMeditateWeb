/**
 * What SahajCloud's custom content endpoints answer, as schemas. The atlas pair is in
 * [../atlas/responses.ts](../atlas/responses.ts), and
 * [docs/rules/zod-validation.md](../../docs/rules/zod-validation.md) owns the boundary both sit
 * on — including why a component may import only the types from here.
 */

import { z } from 'zod'
import { rowsOf } from '@/lib/readable-rows'

/**
 * A background-music track, from `GET /api/meditations/:id/songs`.
 *
 * A fixed minimal projection: no album, artwork, duration or credit. The endpoint does the
 * songTag and `includeForMeditations` selection on the server, and the player layers one of these
 * under the guided voice — so a playable `url` is the whole requirement.
 */
export const meditationSongSchema = z.object({
  id: z.number(),
  title: z.string().catch(''),
  url: z.string().min(1),
})

export type MeditationSong = z.output<typeof meditationSongSchema>

/**
 * What both `related-*` endpoints answer about a card, except its length: each names that field
 * differently, and in a different unit.
 *
 * A card with no title or no thumbnail is refused — a link with no words is one nothing can
 * announce (WCAG 2.1 SC 2.4.4), and these grids draw a poster.
 */
const relatedCardBase = z.object({
  id: z.number(),
  title: z.string().min(1),
  thumbnailUrl: z.string().min(1),
})

/**
 * A meditation related to a lecture, from `GET /api/lectures/:id/related-meditations`
 * (SahajCloud #523).
 *
 * The endpoint ranks by subtle-system-node overlap and answers a fixed card projection, dropping
 * any card with no public title — so the internal `label` never leaks. Meditation titles are not
 * localized, so a non-English locale gets an empty list: a hidden section, not an error.
 *
 * `narratorName` rides along and is not declared: no surface names the narrator.
 */
export const relatedMeditationCardSchema = relatedCardBase.extend({
  durationMinutes: z.number().catch(0),
})

/**
 * A lecture related to a meditation, from `GET /api/meditations/:id/related-lectures` — the mirror
 * of the endpoint above, requiring the site's `audiences`.
 *
 * It answers the full lecture player projection; this keeps the card subset. `duration` is the
 * playable length in seconds, rounded here to the whole minutes a card shows.
 */
export const relatedLectureCardSchema = relatedCardBase
  .extend({ duration: z.number().catch(0) })
  .transform(({ duration, ...card }) => ({
    ...card,
    durationMinutes: Math.round(duration / 60),
  }))

/**
 * What either `related-*` endpoint leaves for the card mapper. `durationMinutes` is `0` where the
 * length is unknown or under half a minute.
 *
 * Both reads in `server/sahajcloud/related.ts` declare this as their return type, so a schema that
 * stopped answering this exact shape is a compile error rather than a drifting second name.
 */
export type RelatedCard = z.output<typeof relatedMeditationCardSchema>

/**
 * One lecture in a `content-index` block's `/api/lectures/for-audience` feed.
 *
 * The one content-index type the SDK cannot read: the feed is audience-gated and answers a fixed
 * shape, so it takes no `select`. The poster arrives as a flat `thumbnailUrl` rather than a
 * populated `thumbnail` relationship, and `userChoices` are the card's filter facets, each with a
 * `null` title where SahajCloud holds none.
 */
export const lectureFeedCardSchema = z.object({
  id: z.number(),
  title: z.string().min(1),
  thumbnailUrl: z.string().catch(''),
  userChoices: rowsOf(z.object({ id: z.number(), title: z.string().nullable() })),
})

export type LectureFeedCard = z.output<typeof lectureFeedCardSchema>
