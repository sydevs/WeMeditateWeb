/**
 * One read of each site global per request. Every page needs `wm-web-translations`, and every
 * chromed page also needs `wm-web-config`.
 *
 * The two are memoised **separately**, through `perRequest` (`server/request-memo.ts`), which owns
 * the keying and the lifetime. That split matters: `+onBeforeRender` runs for every route, the
 * embed ones included, which deliberately fetch no config — loading them together would make
 * every iframe embed pay for a populated config read it never renders.
 */

import { render } from 'vike/abort'
import type { PageContextServer } from 'vike/types'
import { getWebConfig, getWebTranslations } from './sahajcloud'
import { warnOnce } from './error-utils'
import { loadLivePreview, previewArgs } from './live-preview'
import { perRequest } from './request-memo'
import type { Locale, WebConfig } from '@/types/sahajcloud'
import type { SahajCloudWebTranslations, WebTranslations } from '@/lib/i18n/web-translations'
import { EN_TRANSLATIONS, getT, type TFunction } from '@/lib/i18n/i18n'
import { withA11yFor } from '@/lib/i18n/a11y/catalog'

export interface SiteContext {
  settings: WebConfig
  translations: WebTranslations
  locale: Locale
  /** The accessor bound to this request's locale and strings. */
  t: TFunction
}

const translationsCache = new WeakMap<object, Promise<WebTranslations>>()
const contextCache = new WeakMap<object, Promise<SiteContext>>()

/** True when the global carries no strings at all, at any depth. */
function isEmpty(translations: SahajCloudWebTranslations): boolean {
  const hasString = (node: unknown): boolean => {
    if (typeof node === 'string') return node.trim().length > 0
    if (node === null || typeof node !== 'object') return false

    return Object.values(node).some(hasString)
  }

  return !hasString(translations)
}

/**
 * Loads the locale's UI strings, once per request, degrading to the declared English where the
 * read fails or answers an empty global.
 *
 * ⚠ SahajCloud fills every declared key from code — the locale's override, its machine
 * translation, then English (SahajCloud #1377) — so a short answer is an upstream fault, never a
 * half-published locale, and nothing here merges. Either degrade is met on every render, so each
 * reaches Sentry through `warnOnce`.
 *
 * Whichever strings result, the locale's screen-reader strings are mounted last, so even the
 * English fallback speaks the visitor's language there.
 */
export function loadTranslations(pageContext: PageContextServer): Promise<WebTranslations> {
  const locale = pageContext.locale

  return perRequest(translationsCache, pageContext, () =>
    loadLivePreview(pageContext)
      .then((preview) =>
        // Only under the `wm-web-translations` scope: a preview of a PAGE
        // should render that page's draft inside the published chrome an
        // ordinary visitor sees, not a second document's unsaved edits.
        getWebTranslations({ locale, ...previewArgs(preview, 'wm-web-translations') }),
      )
      .then((translations) => {
        if (!isEmpty(translations)) return translations

        console.warn(
          `[loadTranslations] "${locale}" returned no strings; using the declared English`,
        )
        warnOnce(locale, 'Translations global is empty; rendering the declared English', {
          source: 'loadTranslations',
          extra: { locale },
        })

        return EN_TRANSLATIONS
      })
      .catch((error: unknown) => {
        console.warn(`[loadTranslations] read failed for "${locale}":`, error)
        warnOnce(locale, 'Translations read failed; rendering the declared English', {
          source: 'loadTranslations',
          extra: { locale },
        })

        return EN_TRANSLATIONS
      })
      .then((translations) => withA11yFor(translations, locale)),
  )
}

/**
 * Loads the site config and the locale's UI strings, once per request. Throws Vike's 404 where the
 * URL carries a locale the site does not offer; `getWebConfig` normalises an unconfigured
 * `availableLocales` to `['en']`, so English always resolves. A failed config read propagates —
 * without it there is no navigation and no home page, so the error page is the honest answer.
 *
 * `everyLocale` lifts the 404 for a route that answers in every locale SahajCloud defines, offered
 * here or not: the atlas, whose other language pages SahajCloud links to `/{locale}/map`
 * (sydevs/SahajAtlasWeb#667).
 */
export function loadSiteContext(
  pageContext: PageContextServer,
  { everyLocale = false }: { everyLocale?: boolean } = {},
): Promise<SiteContext> {
  // ⚠ The memo keys on the request alone, so the flag belongs to whichever caller asks first —
  // each route's `data()` is the only one today. Keying the memo on the flag instead would load
  // the globals twice for the one request it is meant to load them once for.
  return perRequest(contextCache, pageContext, async () => {
    const locale = pageContext.locale

    const preview = await loadLivePreview(pageContext)

    const [settings, translations] = await Promise.all([
      getWebConfig({ locale }),
      loadTranslations(pageContext),
    ])

    // A locale prefix the site does not offer is not a page: 404 rather than rendering English
    // under a French URL.

    // ⚠ **Except under preview.** `availableLocales` is an operator's list, so a translator
    // working in a locale nobody has added yet would 404 before rendering a single string. The
    // list exists to stop the PUBLIC meeting a half-translated site.
    if (!everyLocale && !preview.active && !settings.availableLocales.includes(locale)) {
      throw render(404, `Locale "${locale}" is not available.`)
    }

    // `getT`, not `createT`: `useT()` builds the component tree's accessor the
    // same way, so both sides of a render share one closure pair per request.
    return { settings, translations, locale, t: getT(translations, locale) }
  })
}
