/**
 * Application-specific type definitions for SahajCloud content.
 *
 * These types give the application a stable API, independent of the
 * auto-generated PayloadCMS types. They add app-specific conveniences,
 * like the Locale type and list-item types.
 */

import type {
  Config,
  Form,
  Page,
  Meditation,
  Image,
  Author,
  Video,
  Lecture,
  WmWebConfig,
} from './payload/payload-types'

export type { Page, Meditation, Image, Author, Video, Lecture }

/**
 * A form as an embedded relationship returns it: the fields `FormBuilder` renders
 * and submits with, and nothing else.
 *
 * Not `Form`. A narrow `select` returns none of a form's other columns — not
 * even `createdAt` — so asserting the full document would be asserting
 * something false, and would let the select and its renderer drift silently.
 * `EMBEDDED_FORM_SELECT` in [selects.ts](../server/sahajcloud/selects.ts) is checked against
 * `EmbeddedFormSelect` below, so dropping a key from either one is a compile
 * error in the other.
 */
export type EmbeddedForm = Pick<
  Form,
  | 'id'
  | 'title'
  | 'fields'
  | 'submitButtonLabel'
  | 'confirmationType'
  | 'confirmationMessage'
  | 'redirect'
  | 'actionType'
>

/** The `select` shape that returns exactly an {@link EmbeddedForm}. `id` always comes back. */
export type EmbeddedFormSelect = { [K in Exclude<keyof EmbeddedForm, 'id'>]: true }

// Re-exports the normalized Lecture view model. This pure module is shared
// by the server fetcher and the client live preview.
// See lib/content/lecture-shape.ts.
export type { ResolvedLecture } from '@/lib/content/lecture-shape'

/**
 * A page as the site config populates it: a nav link's label and target, plus the `meta` an
 * article card and a `DiscoverMeditation` action draw from.
 *
 * Not `Page`. `WEB_CONFIG_POPULATE` gives these relationships five fields, so asserting the full
 * document would let `page.content` typecheck here and arrive `undefined` at runtime.
 * `NAV_PAGE_SELECT` in [selects.ts](../server/sahajcloud/selects.ts) is checked against
 * `NavPageSelect` below, so dropping a key from either is a compile error in the other.
 */
export type NavPage = Pick<Page, 'id' | 'title' | 'slug' | 'path'> & {
  meta?: Pick<NonNullable<Page['meta']>, 'title' | 'image' | 'description'>
}

/**
 * The `select` shape that returns exactly a {@link NavPage}. Derived from it,
 * so the two cannot drift. `id` always comes back.
 */
export type NavPageSelect = Record<Exclude<keyof NavPage, 'id' | 'meta'>, true> & {
  meta: Record<keyof NonNullable<NavPage['meta']>, true>
}

/**
 * WebConfig with populated relationships.
 *
 * These queries always use depth: 2, so every relationship field is a
 * populated object rather than a bare id — populated to the fields
 * `WEB_CONFIG_POPULATE` names, which is what makes these {@link NavPage} and
 * not `Page`.
 */
export interface WebConfig extends Omit<
  WmWebConfig,
  | 'homePage'
  | 'featuredPages'
  | 'featuredArticles'
  | 'classPages'
  | 'knowledgePages'
  | 'infoPages'
  | 'availableLocales'
> {
  /**
   * The locales the site offers, never empty: `getWebConfig` normalises an
   * unconfigured SahajCloud row to `['en']`. A locale prefix outside this set 404s.
   */
  availableLocales: Locale[]
  /**
   * Only the slug: `/` reads the page itself, as any slug does. `null` when the
   * configured home page is unpublished (a bare id).
   */
  homePage: Pick<Page, 'slug'> | null
  featuredPages: NavPage[]
  featuredArticles: NavPage[]
  classPages: NavPage[]
  knowledgePages: NavPage[]
  infoPages: NavPage[]
}

/**
 * Available locales extracted from PayloadCMS Config.
 *
 * Codes match PayloadCMS and the URL prefix exactly, region included and
 * cased as SahajCloud stores it (`pt-BR`, `en-AU`). A route or query that
 * lowercases the region will not resolve.
 */
export type Locale = Config['locale']

/** Page status enum */
export type PageStatus = 'draft' | 'published'
