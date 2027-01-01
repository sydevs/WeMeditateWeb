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

import type { ContentIndexBlock } from '@/types/payload/payload-types'
import type { LectureFeedCard, RelatedCard } from './responses'
// Type-only import (erased at build): reuse the audio player's Track shape so the
// songs content-index feeds MusicLibrary without a parallel type.
import type { Track } from '@/lib/media/audio'
import type { TimeOfDay } from './time-of-day'
import type { TranslationKey } from '@/lib/i18n/i18n'
import type { PopulatedImage } from './records/image'
import type { PageFields } from './records/page'
import type { AspectRatio } from '@/lib/media/cloudflare-images'
import { documentHref, type EmbeddableCollection } from '@/lib/urls/document-routes'

/** The `pages` collection's tag enum (drives page content-index facets). */
export type PageTag = NonNullable<PageFields['tags']>[number]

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
  resolvedItems?: CardItem[] | null
  /** Playable tracks for the songs type (attached in +data). */
  resolvedTracks?: Track[] | null
  /** Choices for the user-choices type (attached in +data). */
  resolvedChoices?: ChoiceItem[] | null
  /** The visitor's time of day, or `null` where Cloudflare gave no usable time zone. */
  resolvedSlot?: TimeOfDay | null
}

/**
 * One user choice a `user-choices` block lists. The block's own filters decide which kinds (mood,
 * goal, duration) it holds, and whether they are featured.
 */
export interface ChoiceItem {
  id: string
  title: string
  /** A hex colour, which SahajCloud validates on save. */
  color: string | null
  /**
   * The choice's SVG icon. ⚠ Not gated: a component that draws it inside a CSS `url("…")` passes
   * it through `cssUrl` first.
   */
  iconUrl: string | null
  /**
   * The link to the meditation for each time of day, in the order a day runs. It holds only
   * published meditations, and at least one.
   */
  slots: Partial<Record<TimeOfDay, string>>
}

/**
 * Every `content-index` block's `fields` object in a lexical tree, in
 * document order.
 *
 * ⚠ **The objects come back by reference**, which is what lets
 * `server/sahajcloud/content-index.ts` fill each block's resolved list in place before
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
export interface CardItem {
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

/**
 * Page-tag facets for a `pages` card, as the enum value and its visible label.
 *
 * Returns `undefined`, not `[]`, when empty, so the field is omitted.
 */
export function pageTagFacets(
  tags: PageFields['tags'],
  pageTagLabels: PageTagLabels = {},
): CardItem['tags'] {
  const facets = (tags ?? [])
    // SahajCloud can add a tag before this build knows it.
    .filter((t) => Object.hasOwn(PAGE_TAG_KEYS, t))
    // A label the caller did not supply falls back to the enum value, so
    // a SahajCloud gap shows the identifier instead of an empty pill.
    .map((t) => ({ id: t, label: pageTagLabels[t] ?? t }))

  return facets.length > 0 ? facets : undefined
}

/**
 * User-choice facets for a `lectures` card, from the feed's `userChoices`.
 *
 * A choice with no title has no label to show, so it is no facet. As above, empty is `undefined`.
 */
export function lectureChoiceFacets({
  userChoices,
}: Pick<LectureFeedCard, 'userChoices'>): CardItem['tags'] {
  const facets = userChoices.flatMap(({ id, title }) =>
    title ? [{ id: String(id), label: title }] : [],
  )

  return facets.length > 0 ? facets : undefined
}

/**
 * Maps a content-index API document to a card.
 *
 * It does not know which collection the document came from. The caller does, and passes what only
 * that collection can answer: the link, the image, the facets and the play button.
 *
 * A document with no title is dropped, like one with no route: a card is a link, and a link with
 * no words is one nothing can announce and nobody can see (WCAG 2.1 SC 2.4.4). Never a fallback to
 * another field — `Meditations.label` is SahajCloud's internal name.
 */
export function contentIndexCard(
  doc: { id: string | number; title?: string | null },
  card: {
    href: string | null
    image?: (Pick<PopulatedImage, 'url'> & Partial<PopulatedImage>) | null
    playButton?: boolean
    durationMinutes?: number
    tags?: CardItem['tags']
  },
): CardItem | null {
  const { id, title } = doc

  if (!card.href || !title) {
    return null
  }

  return {
    id,
    title,
    href: card.href,
    thumbnailSrc: card.image?.url ?? '',
    thumbnailAlt: card.image?.alt ?? title,
    aspectRatio: card.image?.aspectRatio,
    playButton: card.playButton ?? false,
    durationMinutes: card.durationMinutes,
    tags: card.tags,
  }
}

/**
 * Cards for the documents a `related-*` endpoint ranked (SahajCloud #523).
 *
 * Every poster is drawn 16:9: a meditation's is close to it, and a lecture's is YouTube's. The
 * minutes badge is left out below one minute, because "0 min" says nothing.
 */
export function relatedCards(collection: EmbeddableCollection, cards: RelatedCard[]): CardItem[] {
  return cards.flatMap(
    (card) =>
      contentIndexCard(card, {
        href: documentHref(collection, card.id),
        image: { url: card.thumbnailUrl, aspectRatio: 'video' },
        playButton: true,
        durationMinutes: card.durationMinutes >= 1 ? card.durationMinutes : undefined,
      }) ?? [],
  )
}
