/**
 * Where a data hook sends a request that belongs at another locale's address.
 */

import type { PageContextServer } from 'vike/types'
import { modifyUrl } from 'vike/modifyUrl'
import type { Locale } from '@/types/sahajcloud'
import { localePath } from '@/lib/urls/urls'

/**
 * The URL of `path` in `locale`, keeping the request's whole query string: a `?utm_source` survives
 * the hop, and live preview's credential rides there.
 *
 * `path` is already normalized and carries no locale prefix, which is what `+onBeforeRoute` leaves
 * in `urlPathname`; `localePath` adds the prefix, and none for English.
 */
export function localeRedirectUrl(
  pageContext: Pick<PageContextServer, 'urlParsed'>,
  locale: Locale,
  path: string,
): string {
  return modifyUrl(pageContext.urlParsed.href, { pathname: localePath(locale, path) })
}
