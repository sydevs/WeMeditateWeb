/** Reads the `wm-web-translations` global. */

import { createPayloadClient } from './payload-client'
import type { Locale } from '@/types/sahajcloud'
import {
  WEB_TRANSLATIONS_SELECT,
  type SahajCloudWebTranslations,
} from '@/lib/i18n/web-translations'
import { withRetryUnlessPreview } from './query'

/**
 * Gets the UI strings for a locale, from the `wm-web-translations` global. SahajCloud fills every
 * declared key on an API-client read (SahajCloud #1377) — the locale's published override, then
 * its committed machine translation, then English — so the site does no merge of its own and a
 * locale nobody published still serves machine text rather than `{}`.
 *
 * Errors propagate; `readTranslations` degrades to the declared English. The result holds no
 * screen-reader strings: SahajCloud declares none, and `readTranslations` mounts them from
 * `lib/i18n/a11y/`.
 *
 * @param options.locale - The locale to retrieve strings in
 * @param options.preview - If true, fetch with preview credentials
 */
export async function getWebTranslations(options: {
  locale: Locale
  preview?: boolean
  previewToken?: string
}): Promise<SahajCloudWebTranslations> {
  const isPreview = options.preview === true

  return withRetryUnlessPreview(
    async () => {
      const client = createPayloadClient({
        preview: isPreview,
        previewToken: options.previewToken,
      })

      const translations = await client.findGlobal({
        slug: 'wm-web-translations',
        // The groups hold plain strings. Nothing to populate.
        depth: 0,
        locale: options.locale,
        // ⚠ Load-bearing, and it was missing: the header alone unlocks the
        // right to read a draft, it does not ASK for one. Without this a
        // translator previewing their own edit saw published copy, which is
        // the whole defect SahajCloud#776 was filed about.
        draft: isPreview,
        select: WEB_TRANSLATIONS_SELECT,
      })

      // `lib/i18n/schema.json` leads the generated type by a sync cycle, so a
      // declared key can be missing from the read's own type. `GroupValue`'s
      // optional leaves are what leave this cast checked for everything else.
      return translations as SahajCloudWebTranslations
    },
    // `readTranslations` wraps this in `degrade`, which is the one report of a
    // failure met on every render. Reporting here too would bill an event per
    // page view for the same standing gap.
    { preview: isPreview, reportFailure: false },
  )
}
