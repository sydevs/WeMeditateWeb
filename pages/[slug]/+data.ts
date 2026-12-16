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
import { localePath, normalizeContentPath } from '@/lib/urls/urls'
import { documentHref } from '@/lib/urls/document-routes'
import { redirect, render } from 'vike/abort'
import { modifyUrl } from 'vike/modifyUrl'

export interface PageData {
  page: Page
  settings: WebConfig
  locale: Locale
  slug: string
  /**
   * Everything the `<head>` publishes for this URL. Built here, where the
   * document is in hand, and rendered by `lib/seo/head-html.ts`.
   *
   * shortcut: the whole document, graph descriptors included, rides `data`
   * to the browser, which reads only its title and description — 1.5 KB on a
   * plain page, 5.7 KB on a listing with two content indexes. Move the
   * render-only half onto `pageContext` once a page's payload is measured as
   * a problem.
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

  // Keeps the query string: a `?utm_source` survives the hop, and live
  // preview's credential rides there.
  const redirectTo = (path: string) =>
    modifyUrl(pageContext.urlParsed.href, { pathname: localePath(locale, path) })

  // One answer to "does this request read drafts", shared by the page read and
  // the canonical redirect below.
  const pageRead = previewArgs(preview)

  // ⚠ Read from the path, not from `slug`. `+onBeforeRoute` routes `/` as
  // `/index`, but its 301 away from a requested `/index` anchors on the whole
  // pathname — so `/anything/index` reaches here with the terminal slug
  // `index` and is not the root. Keying on the slug served the home page at
  // every such URL.
  const isHome = normalizeContentPath(pageContext.urlPathname) === '/'

  // `/` serves the config's home page, so its slug is known only once the
  // config is in. It is then read, and advertises its locales, exactly as the
  // page at its own slug would.
  let pageSlug = slug

  if (isHome) {
    const { homePage } = (await site).settings

    if (!homePage) {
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

  // `homePage` is served at `/`, so its own slug is a second URL for one
  // document. That slug is empty today, but an editor can fill it in, so the
  // answer comes from the config rather than from the emptiness holding.
  //
  // 302, not `/index`'s 301: a routing spelling is permanent, an editor's
  // slug is not, and a cached 301 would outlive a `homePage` change.
  //
  // ⚠ Never at `/` itself. A home page an editor slugged `index` would
  // otherwise redirect `/` to `/`, and the site's front page would answer only
  // a redirect loop.
  if (!isHome && settings.homePage?.slug && slug === settings.homePage.slug) {
    throw redirect(redirectTo('/'), 302)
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
    normalizeContentPath(pageContext.urlPathname) !== canonicalPath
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
      // Published in SahajCloud and offered by the site. Empty means "no
      // translations", and the page then advertises its canonical alone.
      locales: advertisedLocales(status, settings.availableLocales),
      route: seoRoute(pageContext, t),
    }),
  }
}
