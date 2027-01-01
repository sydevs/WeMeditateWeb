/**
 * The Page fields the site reads. A page has no converter: `PageTemplate` draws the record as it
 * is, and the heading and the `<head>` differ on purpose, so there is no shared answer to convert to.
 */

import type { Author, Page, Video } from '@/types/payload/payload-types'
import type { Relation } from '@/lib/content/payload-relationships'
import type { ImageFields } from './image'

/** The author fields the byline and the article's `Person` node read. */
export type AuthorFields = Pick<Author, 'name' | 'title' | 'description'> & {
  photo?: Relation<ImageFields>
}

/** The featured-video fields the player reads. */
export type VideoFields = Pick<Video, 'hlsUrl' | 'title' | 'subtitles'> & {
  thumbnail?: Relation<ImageFields>
}

/** The fields the page route reads, which `PAGE_SELECT` must name. */
export type PageFields = Pick<
  Page,
  'id' | 'title' | 'slug' | 'path' | '_status' | 'content' | 'tags' | 'createdAt' | 'updatedAt'
> & {
  author?: Relation<AuthorFields>
  featuredVideo?: Relation<VideoFields>
  meta?: Pick<NonNullable<Page['meta']>, 'title' | 'description'> & {
    image?: Relation<ImageFields>
  }
}

/**
 * A page as the site config populates it: a nav link's label and target, plus the `meta` an
 * article card and a `DiscoverMeditation` action draw from.
 */
export type NavPage = Pick<Page, 'id' | 'title' | 'slug' | 'path'> & {
  meta?: Pick<NonNullable<Page['meta']>, 'title' | 'image' | 'description'>
}
