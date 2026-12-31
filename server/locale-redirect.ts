import type { PageContextServer } from 'vike/types'
import { redirect } from 'vike/abort'
import type { Locale } from '@/types/sahajcloud'
import { localeRedirectUrl, normalizeContentPath } from '@/lib/urls/urls'
import { loadLivePreview } from './live-preview'

/**
 * Redirects to this same address in `target`, keeping the query string. Does nothing where the
 * request is already in `target`, so it cannot loop, nor in live preview, where an editor must stay
 * on the language they are editing.
 *
 * ⚠ 302, never 301: publishing a translation, or offering a language, must change where the address
 * lands.
 */
export async function redirectToLocale(
  pageContext: PageContextServer,
  target: Locale,
): Promise<void> {
  const preview = await loadLivePreview(pageContext)

  if (preview.active || pageContext.locale === target) return

  const path = normalizeContentPath(pageContext.urlPathname)

  throw redirect(localeRedirectUrl(pageContext.urlParsed.href, target, path), 302)
}
