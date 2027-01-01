import type { PageContextServer } from 'vike/types'
import { redirect } from 'vike/abort'
import type { Locale } from '@/types/sahajcloud'
import { localeRedirectUrl } from '@/lib/urls/urls'
import { loadLivePreview } from './live-preview'
import { loadSiteContext } from './site-context'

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
  // Its 404 for a locale the site does not offer comes before any redirect.
  await loadSiteContext(pageContext)

  const preview = await loadLivePreview(pageContext)

  if (preview.active || pageContext.locale === target) return

  const { urlParsed, urlPathname } = pageContext

  throw redirect(localeRedirectUrl(urlParsed.href, target, urlPathname), 302)
}
