/** Reads a page by slug, and the locales it is published in. */

import { createPayloadClient } from './payload-client'
import { degrade, withRetry } from '@/server/error-utils'
import type { PageFields } from '@/lib/content/records/page'
import type { Locale, PageStatus } from '@/types/sahajcloud'
import { DOCUMENT_READ_DEPTH } from './documents'
import { LocalizedQueryOptions, withRetryUnlessPreview } from './query'
import { PAGE_POPULATE, PAGE_SELECT, PAGE_STATUS_SELECT } from './selects'
import { reportDroppedImages } from '@/server/dropped-images'

/**
 * Retrieves a specific page by slug and locale.
 *
 * @param options - Query options
 * @param options.slug - The page slug to search for
 * @param options.locale - The locale to retrieve the page in
 * @returns The page data or null if not found
 */
export async function getPageBySlug(
  options: LocalizedQueryOptions & {
    slug: string
    preview?: boolean
    previewToken?: string
  },
): Promise<PageFields | null> {
  const isPreview = options.preview === true

  return withRetryUnlessPreview(
    async () => {
      const client = createPayloadClient({
        preview: isPreview,
        previewToken: options.previewToken,
      })

      const result = await client.find({
        collection: 'pages',
        where: {
          slug: { equals: options.slug },
        },
        locale: options.locale,
        // ⚠ Under `draft: true` Payload matches the DRAFT version's slug, so a draft that renames
        // its slug is reachable at its new URL — exactly the URL SahajCloud's `buildPageWebPath`
        // composes for the panel, which is why the two share one composer.
        draft: isPreview,
        limit: 1,
        // Depth 3 so relationships embedded in `content` blocks (showcase,
        // subtle-system) resolve their own thumbnails. The narrow
        // per-collection selects in PAGE_POPULATE keep this small.
        depth: DOCUMENT_READ_DEPTH,
        select: PAGE_SELECT,
        populate: PAGE_POPULATE,
      })

      if (!result?.docs?.length) {
        return null
      }

      const page: PageFields = result.docs[0]

      // Belt and braces for the public path: an API key cannot read drafts
      // without a live-preview credential, so this should be unreachable. Under
      // preview it is exactly what we asked for.
      if (!isPreview && page._status === 'draft') {
        return null
      }

      // Not under preview: an editor mid-edit is looking at the page already,
      // and a draft's gap is not yet anyone else's.
      if (!isPreview) {
        reportDroppedImages(page, options.locale)
      }

      return page
    },
    { preview: isPreview },
  )
}

/**
 * One page's per-locale publish state, `{ en: 'published', de: 'draft' }`, for
 * `advertisedLocales` to turn into an `hreflang` cluster.
 *
 * A **second, locale-agnostic read** beside the content read, never a replacement: `locale: 'all'`
 * turns every localized field into a `{ locale: value }` map, which every consumer of `Page` would
 * have to unpick, so this selects `_status` alone and sends no locale, sharing one edge entry
 * across locales. It answers `{}`, never `null`, and degrades to `{}` after a single attempt.
 *
 * The one cast sits at that boundary: the generated `Page._status` spells the field as the plain
 * string a single-locale read returns, and this is the only read asking for the map.
 */
export async function getPageLocaleStatus(options: {
  slug: string
}): Promise<Partial<Record<Locale, PageStatus>>> {
  return degrade(
    () =>
      withRetry(
        async () => {
          const client = createPayloadClient()

          const result = await client.find({
            collection: 'pages',
            where: { slug: { equals: options.slug } },
            locale: 'all',
            limit: 1,
            depth: 0,
            select: PAGE_STATUS_SELECT,
          })

          return (result?.docs?.[0]?._status ?? {}) as Partial<Record<Locale, PageStatus>>
        },
        // The page content is already in hand when this read fails, so the
        // default 3-attempt backoff would stall TTFB to decorate a `<head>`.
        // `degrade` below is the one report of the failure.
        { maxAttempts: 1, reportFailure: false },
      ),
    {
      source: 'getPageLocaleStatus',
      message: 'Per-locale publish state read failed; emitting no hreflang cluster',
      // No key: a slug is a visitor's route, so each kind of failure is one
      // event for the source, and the slug rides in `extra`.
      fallback: {},
      extra: { slug: options.slug },
    },
  )
}
