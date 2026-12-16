import { redirect } from 'vike/abort'
import { modifyUrl } from 'vike/modifyUrl'
import { PageContext } from 'vike/types'
import { MAP_PREFIX } from '@/lib/atlas/route'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
import { localeFromPath, localePath, normalizeContentPath } from '@/lib/urls/urls'

export function onBeforeRoute(pageContext: PageContext) {
  const { href, pathname } = pageContext.urlParsed
  const { locale, pathWithoutLocale, prefixed, requestedIndex } = localeFromPath(pathname)

  // `/map/world` is the world list spelled out, and SahajCloud's canonical for it is `/map`, so
  // this site never serves it as a second address. Ahead of the `/en` strip, so `/en/map/world`
  // takes one hop. A browser caches a 301 indefinitely, so dropping this later does not give
  // `/map/world` back to anyone who already followed it.
  if (normalizeContentPath(pathWithoutLocale) === `${MAP_PREFIX}/world`) {
    // shortcut: a static 301, right only while the client record has no home region — with one,
    // `/world` becomes the world list's own address, so drop this redirect once one is set.
    throw redirect(modifyUrl(href, { pathname: localePath(locale, MAP_PREFIX) }), 301)
  }

  // A redirect target is a URL, never a spelling only the router uses:
  // `normalizeContentPath` undoes the `/index` below, so `/en` lands on the
  // home page instead of its 200 duplicate.
  if (prefixed && locale === DEFAULT_LOCALE) {
    throw redirect(modifyUrl(href, { pathname: normalizeContentPath(pathWithoutLocale) }), 301)
  }

  if (requestedIndex) {
    throw redirect(modifyUrl(href, { pathname: localePath(locale, '/') }), 301)
  }

  return {
    pageContext: {
      // Make locale available as pageContext.locale.
      locale,
      // Vike's router uses pageContext.urlLogical, not pageContext.urlOriginal.
      // pageContext.urlParsed no longer includes the locale.
      urlLogical: modifyUrl(href, { pathname: pathWithoutLocale }),
    },
  }
}
