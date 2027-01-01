/**
 * Resolves each `content-index` block's live list during SSR, so the renderer has it.
 *
 * SahajCloud publishes the list on the block as `apiEndpoint`, a path and query it computes from
 * the editor's filters. For every type but lectures that query is an ordinary collection read, so
 * the SDK makes it, with this site's own `select`. Anything that cannot be resolved — an unknown
 * type, a failed read, lectures with no audiences — leaves the list empty or absent, never a broken page.
 */

import { tryGetContext } from 'hono/context-storage'
import { parse } from 'qs-esm'
import type { IncomingRequestCfProperties } from '@cloudflare/workers-types'
import { degrade, warnOnce, withRetry } from '@/server/error-utils'
import { timeOfDaySlot } from '@/lib/content/time-of-day'
import type { Audience } from '@/types/payload/payload-types'
import {
  contentIndexBlocks,
  contentIndexCard,
  lectureChoiceFacets,
  pageTagFacets,
  type ContentIndexBlockFields,
  type PageTagLabels,
} from '@/lib/content/blocks'
import { populatedImage } from '@/lib/content/records/image'
import { toTrack } from '@/lib/content/records/song'
import { documentHref } from '@/lib/urls/document-routes'
import { lectureFeedCardSchema } from '@/lib/content/responses'
import { sahajCloudFetchList } from './fetch'
import { createPayloadClient } from './payload-client'
import type { LocalizedQueryOptions } from './query'
import { audienceIdList } from './related'
import {
  PAGE_INDEX_SELECT,
  SONG_INDEX_POPULATE,
  SONG_INDEX_SELECT,
  USER_CHOICE_INDEX_SELECT,
} from './selects'
import { resolveChoices, resolveMeditationCards } from './user-choices'

interface ResolveOptions extends LocalizedQueryOptions {
  /** The site's fixed audiences (WmWebConfig.audiences), which the lectures feed needs. */
  audiences?: (number | Audience)[] | null
  /**
   * Visible labels for the page-tag facets, from SahajCloud
   * (`article.general.tag_*`). `lib/content/blocks.ts` stays free of the
   * translations layer: it takes the resolved map, not the accessor.
   */
  pageTagLabels?: PageTagLabels
}

type PayloadClient = ReturnType<typeof createPayloadClient>

type ListQuery = Pick<Parameters<PayloadClient['find']>[0], 'where' | 'sort'>

/** What a block's list attaches to its fields: at most one of the `resolved*` lists. */
type ResolvedFields = Pick<
  ContentIndexBlockFields,
  'resolvedItems' | 'resolvedTracks' | 'resolvedChoices'
>

/** One block's documents, or `[]` with a report where the read failed. */
function readDocs<T>(
  type: ContentIndexBlockFields['type'],
  read: () => Promise<{ docs?: T[] }>,
): Promise<T[]> {
  return degrade(() => withRetry(async () => (await read()).docs ?? [], { reportFailure: false }), {
    source: 'resolveContentIndexBlocks',
    message: 'content-index read failed; rendering the list empty',
    // The block type, not the page: every page with this type shares one event per kind of failure.
    key: type,
    fallback: [],
    extra: { type },
  })
}

/** Reads and shapes the list one block shows. */
async function resolveList(
  { type, apiEndpoint, limit }: ContentIndexBlockFields,
  { locale, audiences, pageTagLabels }: ResolveOptions,
): Promise<ResolvedFields> {
  // SahajCloud publishes no endpoint for a block whose filters are not filled in.
  if (!apiEndpoint) return {}

  // The editor's filters and order. Its `depth` is not read: each read below sends its own.
  const { where, sort } = parse(apiEndpoint.slice(apiEndpoint.indexOf('?') + 1)) as ListQuery
  const list = { where, sort, limit, locale }

  switch (type) {
    case 'pages': {
      const docs = await readDocs(type, () =>
        createPayloadClient().find({
          collection: 'pages',
          ...list,
          depth: 1,
          select: PAGE_INDEX_SELECT,
        }),
      )

      return {
        resolvedItems: docs.flatMap(
          (doc) =>
            contentIndexCard(doc, {
              href: documentHref('pages', doc),
              image: populatedImage(doc.meta?.image),
              tags: pageTagFacets(doc.tags, pageTagLabels),
            }) ?? [],
        ),
      }
    }

    case 'lectures': {
      const audienceIds = audienceIdList(audiences)

      // The feed refuses a request naming no audience, so with none configured there is no list.
      if (audienceIds.length === 0) return {}

      // `/for-audience` is a custom endpoint answering a fixed shape: it takes no `select`, so
      // its rows are checked row by row instead.
      const docs = await readDocs(type, async () => ({
        docs: await sahajCloudFetchList(
          `${apiEndpoint}&audiences=${audienceIds.join(',')}&locale=${locale}`,
          'resolveContentIndexBlocks(lectures)',
          lectureFeedCardSchema,
        ),
      }))

      return {
        resolvedItems: docs.flatMap(
          (doc) =>
            contentIndexCard(doc, {
              href: documentHref('lectures', doc),
              // A plain URL, where the other collections populate an image.
              image: { url: doc.thumbnailUrl },
              tags: lectureChoiceFacets(doc),
            }) ?? [],
        ),
      }
    }

    case 'songs': {
      const docs = await readDocs(type, () =>
        createPayloadClient().find({
          collection: 'songs',
          ...list,
          // Song to album to artwork.
          depth: 2,
          select: SONG_INDEX_SELECT,
          populate: SONG_INDEX_POPULATE,
        }),
      )

      return { resolvedTracks: docs.flatMap((doc) => toTrack(doc) ?? []) }
    }

    // Both list user choices. Their meditations stay bare ids here, because populated at the
    // page's locale they come back empty outside English (AGENTS.md).
    case 'meditations':
    case 'user-choices': {
      const docs = await readDocs(type, () =>
        createPayloadClient().find({
          collection: 'user-choices',
          ...list,
          depth: 0,
          select: USER_CHOICE_INDEX_SELECT,
        }),
      )

      return type === 'meditations'
        ? { resolvedItems: await resolveMeditationCards(docs) }
        : { resolvedChoices: await resolveChoices(docs) }
    }

    // `type` is cast from SahajCloud's JSON, so it can name a type this build does not know.
    default:
      warnOnce(type, 'content-index block has no query for its type', {
        source: 'resolveContentIndexBlocks',
        extra: { type },
      })

      return {}
  }
}

/**
 * A page's lexical `content` with every `content-index` block's list attached. The input is never
 * mutated: content holding such a block is cloned first, and any other comes back as it is.
 */
export async function resolveContentIndexBlocks<T>(
  content: T,
  options: ResolveOptions,
): Promise<T> {
  // Walked before the clone, so content with no such block — the common
  // case — is never cloned.
  if (contentIndexBlocks(content).length === 0) {
    return content
  }
  const cloned = structuredClone(content)
  // Read once for the whole request: the hour cannot differ between two blocks of one page.
  // ⚠ The only `cf.timezone` read in the app, and it needs an uncached render (CACHING.md).
  // Outside the Workers runtime there is no `cf`, so the slot is null.
  const request = tryGetContext()?.req.raw as
    (Request & { cf?: IncomingRequestCfProperties }) | undefined
  const slot = timeOfDaySlot(request?.cf?.timezone, new Date())

  await Promise.all(
    contentIndexBlocks(cloned).map(async (fields) => {
      Object.assign(fields, await resolveList(fields, options))

      if (fields.type === 'user-choices') fields.resolvedSlot = slot
    }),
  )

  return cloned
}
