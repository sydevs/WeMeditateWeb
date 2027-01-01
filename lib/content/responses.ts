/**
 * What SahajCloud's custom content endpoints answer, as schemas.
 *
 * A collection read is typed by `pnpm types:cms`; a custom root endpoint belongs to no collection
 * and is not in that schema, so these are the contract. Each one is checked where the answer
 * arrives (`server/sahajcloud/fetch.ts`), and the types every consumer reads are inferred from it
 * — so no shape here can be mirrored by hand and then drift.
 *
 * **Only the fields this site reads are declared.** Unknown keys are stripped, so a field
 * SahajCloud adds changes nothing here. Each schema's required fields are the ones a row must
 * carry to render at all: a row missing one is dropped and reported, and the rest still render.
 *
 * ⚠ **This module holds Zod, so a component imports only its types, with `import type`.** That
 * import is erased, which is what keeps Zod out of the browser bundle. Nothing here may be read as
 * a value outside `server/`.
 */

import { z } from 'zod'

/** A row must carry words to be a link, and a picture to be a card. */
const cardText = z.string().min(1)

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
  url: cardText,
})

export type MeditationSong = z.output<typeof meditationSongSchema>

/**
 * A meditation related to a lecture, from `GET /api/lectures/:id/related-meditations`
 * (SahajCloud #523).
 *
 * The endpoint ranks by subtle-system-node overlap and answers a fixed card projection, dropping
 * any card with no public title — so the internal `label` never leaks. Meditation titles are not
 * localized, so a non-English locale gets an empty list: a hidden section, not an error.
 */
export const relatedMeditationCardSchema = z.object({
  id: z.number(),
  title: cardText,
  thumbnailUrl: cardText,
  durationMinutes: z.number().catch(0),
  narratorName: z.string().catch(''),
})

export type RelatedMeditationCard = z.output<typeof relatedMeditationCardSchema>

/**
 * A lecture related to a meditation, from `GET /api/meditations/:id/related-lectures` — the mirror
 * of the endpoint above, requiring the site's `audiences`.
 *
 * It answers the full lecture player projection; this keeps the card subset. `duration` is the
 * playable length, renamed here to say which unit it is in.
 */
export const relatedLectureCardSchema = z
  .object({
    id: z.number(),
    title: cardText,
    thumbnailUrl: cardText,
    duration: z.number().catch(0),
  })
  .transform(({ duration, ...card }) => ({ ...card, durationSeconds: duration }))

export type RelatedLectureCard = z.output<typeof relatedLectureCardSchema>

/**
 * One lecture in a `content-index` block's `/api/lectures/for-audience` feed.
 *
 * The one content-index type the SDK cannot read: the feed is audience-gated and answers a fixed
 * shape, so it takes no `select`. The poster arrives as a flat `thumbnailUrl` rather than a
 * populated `thumbnail` relationship, and `userChoices` are the card's filter facets, guarded
 * where they are read because the feed may answer either bare ids or populated documents.
 */
export const lectureFeedCardSchema = z.object({
  id: z.number(),
  title: cardText,
  thumbnailUrl: z.string().catch(''),
  userChoices: z.array(z.unknown()).catch([]),
})

export type LectureFeedCard = z.output<typeof lectureFeedCardSchema>
