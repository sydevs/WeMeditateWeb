/**
 * App-side helpers for the custom Lexical blocks embedded in `pages.content`. The lexical tree
 * types a block's `fields` as `[k: string]: unknown`, so a converter casts them to the generated
 * `*Block` interface in `payload-types.ts`, and a field `pnpm types:cms` renames is then a compile
 * error where it is read. A generated interface describes a *saved* block, while live preview
 * renders an unsaved one, so a converter still guards a field the schema requires.
 *
 * Helpers turning block fields into component props live here rather than in the converters, so
 * they stay unit-testable without rendering.
 */

import type {
  Album,
  ContentIndexBlock,
  Image,
  SongTag,
  UserChoice,
} from '@/types/payload/payload-types'
import type { Page } from '@/types/sahajcloud'
// Type-only import (erased at build): reuse the audio player's Track shape so the
// songs content-index feeds MusicLibrary without a parallel type.
import type { Track } from '@/lib/media/audio'
import type { TimeOfDay } from './time-of-day'
import { documentHref, type RelationValue } from '@/lib/urls/document-routes'
import type { TranslationKey } from '@/lib/i18n/i18n'
import { isPopulated } from './payload-relationships'
import { nearestAspectRatio, type AspectRatio } from '@/lib/media/cloudflare-images'

/** The `pages` collection's tag enum (drives page content-index facets). */
export type PageTag = NonNullable<Page['tags']>[number]

/**
 * Every page-tag enum value, in schema order. The values are the stable
 * filter IDs; their visible labels come from SahajCloud
 * (`article.general.tag_*`), supplied as `pageTagLabels`.
 */
export const PAGE_TAG_KEYS = {
  wisdom: 'article.general.tag_wisdom',
  lifestyle: 'article.general.tag_lifestyle',
  creativity: 'article.general.tag_creativity',
  event: 'article.general.tag_event',
  technique: 'article.general.tag_technique',
  'subtle-system': 'article.general.tag_subtle_system',
} as const satisfies Record<PageTag, TranslationKey>

/** Visible label per page tag, resolved from SahajCloud by the caller. */
export type PageTagLabels = Partial<Record<PageTag, string>>

/**
 * `content-index` — every stored field of the generated block, plus what the server-side
 * pre-resolve pass in `+data` attaches. The editor stores none of the `resolved*` fields. The
 * `*Filters` fields mirror the SahajCloud schema, but rendering does not use them: facets come
 * from the resolved items' own `tags` instead.
 */
export interface ContentIndexBlockFields extends Omit<
  ContentIndexBlock,
  'id' | 'blockName' | 'blockType'
> {
  /** Cards for pages, lectures, and meditations (attached in +data). */
  resolvedItems?: ResolvedCardItem[] | null
  /** Playable tracks for the songs type (attached in +data). */
  resolvedTracks?: Track[] | null
  /** Featured moods for the user-choices type (attached in +data). */
  resolvedMoods?: ResolvedMood[] | null
  /**
   * The slot resolved from the visitor's Cloudflare zone, or `null` where there was none to read.
   */
  resolvedSlot?: TimeOfDay | null
}

/**
 * One featured mood a `user-choices` block offers, with the meditation it opens for each time of
 * day.
 *
 * Every slot here has a published meditation: a slot whose meditation is a draft or gone is
 * dropped during the resolve, so no entry links nowhere. A mood left with no slot at all is
 * dropped with it.
 */
export interface ResolvedMood {
  id: string
  /** The choice's own localized title. Nothing here adds wording. */
  title: string
  /** The editor's hex colour, or `null` where it is unset or not a hex value. */
  color: string | null
  /** The choice's SVG, gated for a CSS `url()`, or `null` where it is unset or refused. */
  iconUrl: string | null
  /** The meditation href for each slot this mood has a published meditation in. */
  slots: Partial<Record<TimeOfDay, string>>
}

/**
 * Every `content-index` block's `fields` object in a lexical tree, in
 * document order.
 *
 * ⚠ **The objects come back by reference**, which is what lets
 * `server/content-index.ts` fill each block's resolved list in place before
 * SSR. The head reads the same lists (`lib/seo/content-seo.ts`).
 */
export function contentIndexBlocks(content: unknown): ContentIndexBlockFields[] {
  const found: ContentIndexBlockFields[] = []
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(walk)

      return
    }
    if (node && typeof node === 'object') {
      const candidate = node as { type?: unknown; fields?: { blockType?: unknown } }

      if (candidate.type === 'block' && candidate.fields?.blockType === 'content-index') {
        found.push(candidate.fields as ContentIndexBlockFields)
      }
      Object.values(node).forEach(walk)
    }
  }

  walk(content)

  return found
}

// --- Shared card shape + helpers ---

/** A grid or card item shape, structurally compatible with `ContentGridItem`.
 * `tags` are the item's own facets (page-tag enum, or lecture user-choices),
 * used by `ContentIndex` for client-side filter pills. Strip `tags` before
 * spreading onto `ContentCard`, which forwards unknown props to the DOM. */
export interface ResolvedCardItem {
  id: string | number
  title: string
  href: string
  thumbnailSrc: string
  thumbnailAlt?: string
  aspectRatio?: AspectRatio
  playButton?: boolean
  durationMinutes?: number
  badge?: string
  tags?: { id: string; label: string }[]
}

/** A populated image resolved to the fields the `Image` atom needs. */
export interface PopulatedImage {
  url: string
  alt: string
  width?: number
  height?: number
  /** Nearest configured Cloudflare aspect ratio for the intrinsic dimensions. */
  aspectRatio: AspectRatio
  /**
   * The image's attribution, trimmed, present only when a read selected it
   * and an editor typed one. SahajCloud stores an unset credit as `""` on
   * most images, and a typed one can carry trailing space.
   */
  credit?: string
}

/** Resolves an upload or relationship ref to image fields, or `null` if unpopulated. */
export function populatedImage(ref: unknown): PopulatedImage | null {
  if (!isPopulated<Image>(ref) || typeof ref.url !== 'string' || ref.url.length === 0) {
    return null
  }

  return {
    url: ref.url,
    alt: ref.alt ?? '',
    width: ref.width ?? undefined,
    height: ref.height ?? undefined,
    aspectRatio: nearestAspectRatio(ref.width, ref.height),
    credit: typeof ref.credit === 'string' ? ref.credit.trim() || undefined : undefined,
  }
}

/** Coerces a possibly null or absent SahajCloud text field to a string. */
export function asText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/** First available card thumbnail across the collections' image fields:
 * `thumbnail` (meditations, lectures), `meta.image` (pages), `album.artwork` (songs). */
function cardImage(doc: Record<string, unknown>): PopulatedImage | null {
  const meta = doc.meta as { image?: unknown } | null | undefined
  const album = doc.album as { artwork?: unknown } | null | undefined

  return (
    populatedImage(doc.thumbnail) ?? populatedImage(meta?.image) ?? populatedImage(album?.artwork)
  )
}

/**
 * Filter facets for a content-index card: page-tag enum labels
 * (`pages`), or populated user-choice titles (`lectures`). Other types
 * carry no card-level facets. Returns `undefined`, not `[]`, when empty,
 * so the field is omitted.
 */
function contentIndexCardTags(
  doc: Record<string, unknown>,
  type: ContentIndexBlockFields['type'],
  pageTagLabels: PageTagLabels = {},
): ResolvedCardItem['tags'] {
  if (type === 'pages') {
    const raw = Array.isArray(doc.tags) ? doc.tags : []
    const facets = raw
      .filter((t): t is PageTag => typeof t === 'string' && Object.hasOwn(PAGE_TAG_KEYS, t))
      // A label the caller did not supply falls back to the enum value, so
      // a SahajCloud gap shows the identifier instead of an empty pill.
      .map((t) => ({ id: t, label: pageTagLabels[t] ?? t }))

    return facets.length > 0 ? facets : undefined
  }

  if (type === 'lectures') {
    const raw = Array.isArray(doc.userChoices) ? doc.userChoices : []
    const facets = raw
      .map((uc) =>
        isPopulated<UserChoice>(uc) && typeof uc.title === 'string' && uc.title.length > 0
          ? { id: String(uc.id), label: uc.title }
          : null,
      )
      .filter((f): f is { id: string; label: string } => f !== null)

    return facets.length > 0 ? facets : undefined
  }

  return undefined
}

/** Web path for a content-index card by type: meditations route by ID,
 * pages by slug, lectures by ID. Other types have no public route (`null`). */
function cardHref(
  type: ContentIndexBlockFields['type'],
  doc: Record<string, unknown>,
  id: string | number,
): string | null {
  if (type === 'meditations') {
    return documentHref('meditations', { id })
  }
  if (type === 'pages' || type === 'lectures') {
    return documentHref(type, doc as RelationValue)
  }

  return null
}

/**
 * Maps a content-index API document to a card for the given content type.
 *
 * A document with no title is dropped, like one with no route: a card is a link, and a link with
 * no words is one nothing can announce and nobody can see (WCAG 2.1 SC 2.4.4). Never a fallback to
 * another field — `Meditations.label` is SahajCloud's internal name.
 */
export function contentIndexCard(
  doc: Record<string, unknown>,
  type: ContentIndexBlockFields['type'],
  pageTagLabels: PageTagLabels = {},
): ResolvedCardItem | null {
  const id = doc.id as string | number | undefined

  if (id == null) {
    return null
  }
  const title = asText(doc.title)
  const href = cardHref(type, doc, id)

  if (!href || title.length === 0) {
    return null
  }
  const img = cardImage(doc)
  // The lectures /for-audience feed returns a plain `thumbnailUrl` string (not a
  // populated `thumbnail` relationship), so fall back to it for the card image.
  const thumbnailUrl = typeof doc.thumbnailUrl === 'string' ? doc.thumbnailUrl : ''

  return {
    id,
    title,
    href,
    thumbnailSrc: img?.url ?? thumbnailUrl,
    thumbnailAlt: img?.alt ?? title,
    aspectRatio: img?.aspectRatio,
    playButton: type === 'meditations',
    durationMinutes:
      type === 'meditations' && typeof doc.durationMinutes === 'number'
        ? doc.durationMinutes
        : undefined,
    tags: contentIndexCardTags(doc, type, pageTagLabels),
  }
}

/**
 * Maps a content-index `songs` API document to a playable {@link Track}
 * for the MusicLibrary organism. Songs with no playable URL are skipped.
 * `duration` is `0` where SahajCloud stores no usable length; AudioPlayer
 * derives the playing track's own from the audio element. `tags` are the
 * populated SongTag slugs, matched against MusicLibrary's filter IDs.
 */
export function contentIndexTrack(doc: Record<string, unknown>): Track | null {
  const url = typeof doc.url === 'string' ? doc.url : ''

  if (url.length === 0) {
    return null
  }
  const album = isPopulated<Album>(doc.album) ? doc.album : null
  const artwork = album ? populatedImage(album.artwork) : null
  // Prefer the album cover. Fall back to the song's own thumbnail when
  // the album has no artwork, or is an unpublished or bare-id relationship.
  const songThumbnail = typeof doc.thumbnailURL === 'string' ? doc.thumbnailURL : ''
  const populatedTags = (Array.isArray(doc.tags) ? doc.tags : []).filter(
    (tag): tag is SongTag => isPopulated<SongTag>(tag) && typeof tag.slug === 'string',
  )
  // The slug is the filter id; the SahajCloud `title` is what the pill shows. A
  // tag with no title falls back to its slug rather than to title-casing,
  // so a SahajCloud gap is visible instead of silently rendering English.
  const tags = populatedTags.map((tag) => ({
    id: tag.slug as string,
    label: typeof tag.title === 'string' && tag.title.length > 0 ? tag.title : (tag.slug as string),
  }))

  return {
    url,
    title: asText(doc.title),
    credit: album?.artist ?? '',
    creditURL: album?.artistUrl ?? '',
    thumbnailURL: artwork?.url ?? songThumbnail,
    duration: typeof doc.duration === 'number' ? doc.duration : 0,
    tags,
  }
}
