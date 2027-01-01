/**
 * The two SahajCloud enums the whole app names. A record's own types live in
 * [lib/content/records/](../lib/content/records/).
 */

import type { Config } from './payload/payload-types'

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
