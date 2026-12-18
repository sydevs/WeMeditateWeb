/** Data fetching for pages in default locale (English). */

import type { PageContextServer } from 'vike/types'
import type { Locale, Page, WebConfig } from '@/types/sahajcloud'
import { getPageBySlug, getPageLocaleStatus } from '@/server/sahajcloud'
import { loadLivePreview, previewArgs } from '@/server/live-preview'
import { loadSiteContext } from '@/server/site-context'
import { advertisedLocales } from '@/lib/seo/hreflang'
import { pageSeo, seoRoute } from '@/lib/seo/content-seo'
import type { SeoDocument } from '@/lib/seo/head'
import { pageTagLabels } from '@/lib/content/page-tag-labels'
import { resolveContentIndexBlocks } from '@/server/content-index'
import { slugSchema } from '@/server/validation'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
import { localeRedirectUrl, normalizeContentPath } from '@/lib/urls/urls'
import { documentHref } from '@/lib/urls/document-routes'
import { redirect, render } from 'vike/abort'

export interface PageData {
  page: Page
  settings: WebConfig
  locale: Locale
  slug: string
  /**
   * Everything the `<head>` publishes for this URL, rendered by `lib/seo/head-html.ts`.
   *
   * shortcut: the whole document, graph descriptors included, rides `data` to the browser, which
   * reads only its title and description — 5.7 KB on a listing with two content indexes. Move the
   * render-only half onto `pageContext` once a page's payload measures as a problem.
   */
  seo: SeoDocument
}

export async function data(pageContext: PageContextServer): Promise<PageData> {
  const { locale, routeParams } = pageContext

  // Validate the slug parameter. Return 404 for an invalid slug.
  let slug: string

  try {
    slug = slugSchema.parse(routeParams.slug)
  } catch (error) {
    throw render(404, error instanceof Error ? error.message : 'Invalid slug')
  }

  const preview = await loadLivePreview(pageContext)
  const site = loadSiteContext(pageContext)

  const { href } = pageContext.urlParsed

  // The address as asked, its locale prefix already stripped by `+onBeforeRoute`.
  const requestedPath = normalizeContentPath(pageContext.urlPathname)

  // Keeps the query string: a `?utm_source` survives the hop, and live
  // preview's credential rides there.
  const redirectTo = (path: string) => localeRedirectUrl(href, locale, path)

  // ⚠ 302, never 301: publishing the translation must change where the address lands.
  const toEnglish = () => redirect(localeRedirectUrl(href, DEFAULT_LOCALE, requestedPath), 302)

  // Not under a live-preview session, whose credential rides in the query and whose
  // `getPageLocaleStatus` reports published state only: the hop would end the session on a page
  // the editor is looking at. Not for English itself, where it would loop.
  const mayFallBackToEnglish = !preview.active && locale !== DEFAULT_LOCALE

  // One answer to "does this request read drafts", shared by the page read and
  // the canonical redirect below.
  const pageRead = previewArgs(preview)

  // ⚠ From the path, not from `slug`: the 301 away from a requested `/index`
  // anchors on the whole pathname, so `/anything/index` arrives with the
  // terminal slug `index` and is not the root.
  const isHome = requestedPath === '/'

  // `/` serves the config's home page, so its slug is known only once the
  // config is in. It is then read, and advertises its locales, exactly as the
  // page at its own slug would.
  let pageSlug = slug

  if (isHome) {
    const { homePage, availableLocales } = (await site).settings

    if (!homePage) {
      // `getWebConfig` nulls `homePage` when it arrives as a bare id, which is exactly a home
      // page unpublished in this locale, and the page is never read, so the status read that
      // `/about` consults is not in hand. Only whether English is offered is known here.
      if (mayFallBackToEnglish && availableLocales.includes(DEFAULT_LOCALE)) {
        throw toEnglish()
      }

      throw render(404, 'Homepage not configured.')
    }
    pageSlug = homePage.slug
  }

  // Fetch the config, the page, and its per-locale publish state together.
  // The status read needs only the slug, so making it wait on the other two
  // would add a round trip to TTFB for a `<head>` annotation.
  const [{ settings, t }, page, status] = await Promise.all([
    site,
    getPageBySlug({ slug: pageSlug, locale, ...pageRead }),
    getPageLocaleStatus({ slug: pageSlug }),
  ])

  // Published in SahajCloud and offered by the site; a failed status read answers `{}`, which
  // claims nothing. Empty means "no translations", and the page advertises its canonical alone.
  const advertised = advertisedLocales(status, settings.availableLocales)

  // `homePage` is served at `/`, so its own slug is a second URL for one document. A 302, not
  // `/index`'s 301: an editor's slug is not permanent, and a cached 301 would outlive a change.
  // ⚠ Never at `/` itself — a home page an editor slugged `index` would redirect `/` to `/`,
  // leaving the front page a redirect loop.
  if (!isHome && settings.homePage?.slug && slug === settings.homePage.slug) {
    throw redirect(redirectTo('/'), 302)
  }

  // shortcut: the hop carries the path as asked, so `/it/wrong/kundalini` and `/it/<homeslug>` each
  // chain on to a second 302, the English document's `path` and home slug not being in hand.
  // Upgrade when a crawl reports the chains: read both beside the status.
  if (!page && mayFallBackToEnglish && advertised.includes(DEFAULT_LOCALE)) {
    throw toEnglish()
  }

  if (!page) {
    // Page not found. This is a valid 404 state, not an error.
    throw render(404, 'Page not found.')
  }

  // `/kundalini` and `/wrong/kundalini` both reach the page at
  // `/subtle-system/kundalini`; 302 for the reason the home redirect is one.
  const canonicalPath = documentHref('pages', page)

  if (
    canonicalPath &&
    // ⚠ `/` serves whatever `homePage` names, so sending it to that document's
    // own slug hands it to the branch above, and loops.
    !isHome &&
    // ⚠ The preview panel composes its URL from the editor's unsaved `slug` and
    // `parent` while `path` is the last autosave's, so this would bounce the
    // iframe off the URL the panel just opened.
    !pageRead.preview &&
    requestedPath !== canonicalPath
  ) {
    throw redirect(redirectTo(canonicalPath), 302)
  }
  // Resolve any content-index blocks' live lists for SSR.
  const content = await resolveContentIndexBlocks(page.content, {
    locale,
    audiences: settings.audiences,
    pageTagLabels: pageTagLabels(t),
  })

  const resolved = { ...page, content }

  return {
    page: resolved,
    locale,
    slug,
    settings,
    seo: pageSeo({
      page: resolved,
      settings,
      locales: advertised,
      route: seoRoute(pageContext, t),
    }),
  }
}
