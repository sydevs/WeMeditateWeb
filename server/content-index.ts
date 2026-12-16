/**
 * Server-side pre-resolution for `content-index` blocks, so the renderer has their cards during
 * SSR.
 *
 * A block carries a SahajCloud-computed virtual `apiEndpoint` describing the live list it should
 * show, which an API client cannot fetch as-is: a collection read requires `select`, and the
 * lectures `/for-audience` endpoint needs runtime audience context. This appends what the backend
 * requires and attaches the cards. Anything it cannot resolve — an unknown type, a failed fetch,
 * lectures with no audiences — degrades to an empty list rather than breaking the page.
 */

import { sahajCloudFetch } from './sahajcloud/fetch'
import { tryGetContext } from './sahajcloud/context'
import { degrade, warnOnce, withRetry } from './error-utils'
import { meditationCardsFromChoices, moodsFromChoices, SLOT_FIELDS } from './user-choices'
import { timeOfDaySlot, type TimeOfDay } from '@/lib/time-of-day'
import type { Audience } from '@/types/payload/payload-types'
import type { Locale } from '@/types/sahajcloud'
import {
  contentIndexBlocks,
  contentIndexCard,
  contentIndexTrack,
  type ContentIndexBlockFields,
  type ResolvedCardItem,
  type PageTagLabels,
} from '@/lib/content/blocks'
import { audienceIdList } from './sahajcloud'
// Type-only import (erased at build): the songs index resolves to MusicLibrary tracks.
import type { Track } from '@/lib/media/audio'

/**
 * The slot fields a choice-backed read must select. Taken from `SLOT_FIELDS` rather than a second
 * list: one left out comes back undefined, which reads as "no meditation for this slot" and
 * silently drops the entry.
 */
const SLOT_SELECT = Object.values(SLOT_FIELDS).map((field) => `select[${field}]=true`)

/**
 * Per-type query fragments, appended to the SahajCloud-computed endpoint. `select` is mandatory:
 * the backend rejects an API-client read without it. `populate` returns the related fields a card
 * or track needs, and `depth` reaches them — songs need 2, for album to artwork.
 */
const QUERY_BY_TYPE: Record<
  ContentIndexBlockFields['type'],
  { select: string; populate?: string; depth: number }
> = {
  pages: {
    select:
      'select[title]=true&select[slug]=true&select[path]=true&select[meta]=true&select[tags]=true',
    depth: 1,
  },
  // Both choice-backed types read the same collection, and both leave every slot a bare id:
  // `depth: 0` on purpose, because a populated read at the page's locale answers with nothing
  // (`server/sahajcloud/meditations.ts`). `server/user-choices.ts` reads those ids itself.
  //
  // A `meditations` block names the choices an editor picked and lists the meditations behind
  // them, so it needs each choice's title for the card facet and nothing else.
  meditations: {
    select: ['select[title]=true', ...SLOT_SELECT].join('&'),
    depth: 0,
  },
  // A mood entry is the choice's own title and, for a consumer, its icon and colour. `url` is the
  // icon, and an upload's `url` is a virtual field derived from `filename`, so selecting `url`
  // alone returns null. `type` is read for the one warning that turns on it, not to filter:
  // SahajCloud bakes the editor's own kind and featured filters into the endpoint.
  'user-choices': {
    select: [
      'select[title]=true',
      'select[type]=true',
      'select[url]=true',
      'select[filename]=true',
      'select[color]=true',
      ...SLOT_SELECT,
    ].join('&'),
    depth: 0,
  },
  lectures: {
    select: 'select[title]=true&select[thumbnail]=true&select[userChoices]=true',
    populate: 'populate[user-choices][title]=true',
    depth: 1,
  },
  songs: {
    // A Song is an upload, so `url` and `thumbnailURL` are virtual fields the afterRead hook
    // derives from `filename`: select `filename`, or both return null and every track drops. The
    // same applies to a related image upload, where `populate[images][filename]` is what lets the
    // album artwork's url compute.
    select:
      'select[title]=true&select[album]=true&select[url]=true&select[tags]=true&select[duration]=true&select[thumbnailURL]=true&select[filename]=true',
    populate:
      // `song-tags[title]` is what the filter pills show. Without it the
      // label had to be title-cased from the slug, which was English-only.
      'populate[albums][artist]=true&populate[albums][artistUrl]=true&populate[albums][artwork]=true&populate[song-tags][slug]=true&populate[song-tags][title]=true&populate[images][url]=true&populate[images][filename]=true',
    depth: 2,
  },
}

interface ResolveOptions {
  locale?: Locale
  /** The site's fixed audiences (WmWebConfig.audiences), passed to the lectures
   * `/for-audience` feed so it resolves server-side. */
  audiences?: (number | Audience)[]
  /**
   * Visible labels for the page-tag facets, from SahajCloud
   * (`article.general.tag_*`). `lib/content/blocks.ts` stays free of the
   * translations layer: it takes the resolved map, not the accessor.
   */
  pageTagLabels?: PageTagLabels
}

/**
 * Drops every `key=…` param from a path-and-query string. The SahajCloud-computed endpoint
 * sometimes bakes in its own `depth`, and the per-type one here must be the only one: a duplicate
 * parses to an array, and the backend then 400s ("populate required when depth > 1").
 */
function stripQueryParam(endpoint: string, key: string): string {
  const [path, query = ''] = endpoint.split('?')
  const kept = query.split('&').filter((part) => part !== '' && part.split('=')[0] !== key)

  return kept.length > 0 ? `${path}?${kept.join('&')}` : path
}

/**
 * Gets a content-index block's live list, capped at the block `limit`, for
 * both the card and the track resolver. Degrades to `[]` on a type this
 * build has no query for and on a failed fetch, reporting each; and
 * silently for `user-choices` and for lectures with no audiences.
 */
async function fetchContentIndexDocs(
  fields: ContentIndexBlockFields,
  options: ResolveOptions,
): Promise<Record<string, unknown>[]> {
  const { type, limit, apiEndpoint } = fields

  if (!apiEndpoint) {
    return []
  }
  // Lectures resolve through the /for-audience feed, keyed on the site's
  // fixed audiences. With none configured, the block degrades to empty.
  // This is not an error.
  const audiences = type === 'lectures' ? audienceIdList(options.audiences) : []

  if (type === 'lectures' && audiences.length === 0) {
    return []
  }
  // A block's fields are cast from SahajCloud's JSON (`lib/content/blocks.ts`),
  // so `type` is whatever was published, not the union it is typed as. Reading
  // the lookup, not a list of known types, covers the next type too.
  // `Object.hasOwn`: an inherited key such as `toString` would resolve.
  if (!Object.hasOwn(QUERY_BY_TYPE, type)) {
    console.warn(`[fetchContentIndexDocs] no query for content-index type "${type}"`)
    warnOnce(type, 'content-index block has no query for its type', {
      source: 'fetchContentIndexDocs',
      extra: { type },
    })

    return []
  }
  const { select, populate, depth } = QUERY_BY_TYPE[type]
  // Strip any depth SahajCloud baked into the endpoint so ours is the only one.
  const endpoint = stripQueryParam(apiEndpoint, 'depth')
  const separator = endpoint.includes('?') ? '&' : '?'
  const populateParam = populate ? `&${populate}` : ''
  const localeParam = options.locale ? `&locale=${options.locale}` : ''
  const audiencesParam = audiences.length > 0 ? `&audiences=${audiences.join(',')}` : ''
  const path = `${endpoint}${separator}${select}${populateParam}&depth=${depth}${localeParam}${audiencesParam}`

  // Keyed on the block type: a visitor's route is not in the signature, and
  // every page carrying the same block shares one event per kind of failure.
  return degrade(
    // `withRetry` classifies off the error's own status, so a 5xx retries and a 4xx does not, and
    // `reportFailure: false` leaves the one report of a failure to `degrade` below: the retry is
    // owed whether or not the read degrades quietly (CACHING.md).
    () =>
      withRetry(
        async () => {
          // `sahajCloudFetch`, not `sahajCloudFetchOptional`: this endpoint is one SahajCloud
          // computed for the block, so a 404 is a data gap rather than an answer.
          const json = await sahajCloudFetch<{ docs?: Record<string, unknown>[] }>(
            path,
            `fetchContentIndexDocs(${type})`,
          )
          const docs = json.docs ?? []
          const cap = typeof limit === 'number' ? limit : docs.length

          return docs.slice(0, cap)
        },
        { reportFailure: false },
      ),
    {
      source: 'fetchContentIndexDocs',
      message: 'content-index fetch failed',
      key: type,
      fallback: [],
      extra: { type },
    },
  )
}

/** Gets and maps a content-index block's list to cards (pages, lectures, meditations). */
export async function resolveContentIndexItems(
  fields: ContentIndexBlockFields,
  options: ResolveOptions = {},
): Promise<ResolvedCardItem[]> {
  const docs = await fetchContentIndexDocs(fields, options)

  // A meditations block lists the choices an editor picked, so its cards come from the second
  // read those choices need, not from the docs themselves.
  if (fields.type === 'meditations') {
    return meditationCardsFromChoices(docs)
  }

  return docs
    .map((doc) => contentIndexCard(doc, fields.type, options.pageTagLabels))
    .filter((card): card is ResolvedCardItem => card !== null)
}

/**
 * The slot it is where the visitor is, from the zone Cloudflare resolved for their request, or
 * `null` where there is none to read.
 *
 * ⚠ **The only `cf.timezone` read in the app.** Page HTML is not edge-cached
 * ([CACHING.md](CACHING.md)), so a per-visitor render is safe. Revisit this if HTML caching is
 * ever added: a cached page would serve one visitor's time of day to the next.
 */
function visitorTimeOfDay(now: Date = new Date()): TimeOfDay | null {
  // `cf` is the Workers runtime's own property on the request, which the DOM `Request` type does
  // not declare. `tryGetContext` answers undefined where there is no request at all: a unit
  // render, Ladle, or `pnpm dev` outside the Workers runtime.
  const request = tryGetContext()?.req.raw as
    (Request & { cf?: { timezone?: unknown } }) | undefined
  const zone = request?.cf?.timezone

  return timeOfDaySlot(typeof zone === 'string' ? zone : undefined, now)
}

/** Gets and maps a `songs` content-index block's list to playable tracks. */
export async function resolveContentIndexTracks(
  fields: ContentIndexBlockFields,
  options: ResolveOptions = {},
): Promise<Track[]> {
  const docs = await fetchContentIndexDocs(fields, options)

  return docs.map(contentIndexTrack).filter((track): track is Track => track !== null)
}

/**
 * Walks a page's lexical `content`, resolves every `content-index` block's
 * list, and returns content with `resolvedItems` attached. The input stays
 * untouched: this function never mutates the page object it is handed. It
 * returns a structural clone only when there is at least one
 * content-index block to resolve.
 */
export async function resolveContentIndexBlocks<T>(
  content: T,
  options: ResolveOptions = {},
): Promise<T> {
  // Walked before the clone, so content with no such block — the common
  // case — is never cloned.
  if (!content || typeof content !== 'object' || contentIndexBlocks(content).length === 0) {
    return content
  }
  // Clone so the caller's document is never mutated. Reached only when
  // there is at least one content-index block to resolve.
  const cloned = structuredClone(content)
  const targets = contentIndexBlocks(cloned)

  await Promise.all(
    targets.map(async (fields) => {
      // Songs feed the MusicLibrary organism (tracks and playback), user choices feed a mood
      // list, and every other type feeds a list of cards.
      if (fields.type === 'songs') {
        fields.resolvedTracks = await resolveContentIndexTracks(fields, options)
      } else if (fields.type === 'user-choices') {
        fields.resolvedMoods = await moodsFromChoices(await fetchContentIndexDocs(fields, options))
        fields.resolvedSlot = visitorTimeOfDay()
      } else {
        fields.resolvedItems = await resolveContentIndexItems(fields, options)
      }
    }),
  )

  return cloned
}
