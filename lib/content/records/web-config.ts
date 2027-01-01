/** The `wm-web-config` global, as `getWebConfig` answers it. */

import type { Page, WmWebConfig } from '@/types/payload/payload-types'
import type { Locale } from '@/types/sahajcloud'
import type { NavPage } from './page'

/** The site config, with every unpublished page reference already dropped. */
export type WebConfig = Pick<WmWebConfig, 'audiences'> & {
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
