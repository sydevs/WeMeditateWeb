/**
 * Reads for the atlas SSR routes under `/map` (issue #62). Not one of the collection reads beside
 * it: `GET /api/atlas/seo` and `GET /api/atlas/sitemap` are custom root endpoints belonging to no
 * collection, so the SDK cannot express them, and both go through `server/sahajcloud/fetch.ts`.
 *
 * ## Access
 *
 * The endpoints require the `sahaj-atlas-client` role of whichever key asks — see
 * {@link atlasApiKey} for which one that is. The LOCAL client lacks the role, so these reads 403
 * in local dev and work on the deploy (SahajCloud #646; `docs/local-environment.md` describes the
 * same asymmetry for a stale key). A 403 must therefore degrade rather than 500: an atlas page
 * still renders its widget and its own `<head>`.
 */

import { sahajCloudFetch, sahajCloudFetchOptional } from './fetch'
import { degrade, warnOnce, withRetry } from '@/server/error-utils'
import type { Locale } from '@/types/sahajcloud'
import type { AtlasSeoResponse, AtlasSitemapResponse } from '@/types/atlas'
import type { SitemapUrl } from '@/server/routes/sitemap.xml/sitemap'
import { parseAtlasRoute } from '@/lib/atlas/route'
import { encodeUrl } from '@/lib/urls/urls'

/**
 * Which service these two reads speak for: the one whose atlas pages they are about.
 *
 * Both endpoints answer for the calling key's client, and the atlas subtree belongs to the widget's
 * service, not to this site's own — which owns none, so a sitemap signed with the server key is a
 * valid empty list (#443). Undefined falls back to that server key, so an unconfigured build keeps
 * today's behaviour rather than losing the reads.
 *
 * Read per call, not once: `import.meta.env` is inlined at build time, and a module-level constant
 * could not be stubbed per test.
 */
function atlasApiKey(): string | undefined {
  return import.meta.env.PUBLIC__SAHAJ_ATLAS_KEY || undefined
}

/**
 * Gets the SEO document for one atlas route, or `null` when there is nothing to render
 * server-side. The atlas root is a described route like any other: `/map` and the bare view routes
 * resolve to SahajCloud's `type: 'root'` answer (#64).
 *
 * `null` covers three situations, all rendering the widget alone with the site's default metadata:
 * the string is not a route at all, so {@link parseAtlasRoute} returns null and this never calls
 * out; the route named a document gone upstream; or the read failed. Only the last reaches Sentry.
 *
 * @param options.route - The atlas route as `matchMapRoute` spelled it: decoded,
 *   NFC, never percent-encoded, e.g. `/nl/amsterdam` or `/gb/london/1204`
 * @param options.locale - Locale for the answer's rendering
 * @param options.page - The bare page asking, e.g. `https://wemeditate.com/fr/map` — never the
 *   route under it. SahajCloud reads that page's home view off it (sydevs/SahajAtlasWeb#667).
 */
export async function getAtlasSeo(options: {
  route: string
  locale: Locale
  page?: string
}): Promise<AtlasSeoResponse | null> {
  const target = parseAtlasRoute(options.route)

  // Not a failure, and not a document either: a string this site refuses to
  // read names nothing upstream to ask about.
  if (!target) {
    return null
  }

  // The root's many spellings are one document, and the edge in front of SahajCloud keys on the
  // whole URL, so asking for `/` keeps a crawler grinding through `/map/search` to one cache entry
  // rather than one per spelling. Only the root is collapsed, and a view route under a region asks
  // for the spelling `matchMapRoute` handed over, already decoded.
  const upstreamRoute = target.kind === 'root' ? '/' : options.route

  const read = async () => {
    // A 404 means the route named nothing upstream: a stale inbound link, or
    // a region that has since been unpublished. `sahajCloudFetchOptional` answers it
    // with `null`, which reads the same as the no-target case above.
    const answer = await withRetry(
      () =>
        sahajCloudFetchOptional<AtlasSeoResponse>(
          `/api/atlas/seo?route=${encodeURIComponent(upstreamRoute)}` +
            `&locale=${encodeURIComponent(options.locale)}` +
            (options.page ? `&page=${encodeURIComponent(options.page)}` : ''),
          `getAtlasSeo(${upstreamRoute})`,
          atlasApiKey(),
        ),
      { reportFailure: false },
    )

    // The root answer is built from a global rather than a document, so it has
    // nothing to go missing: a 404 here means the atlas root is misconfigured
    // upstream, not that an inbound link went stale. Left silent it restores
    // the undescribed `/map` of #64 with nothing to say why.
    if (!answer && target.kind === 'root') {
      console.warn(`[getAtlasSeo] no document for the atlas root (asked for ${options.route})`)
      warnOnce(options.locale, 'getAtlasSeo got no document for the atlas root', {
        source: 'getAtlasSeo',
        extra: { askedFor: options.route, locale: options.locale },
      })
    }

    return answer
  }

  // Crawlers and no-JS visitors rely on the server-rendered half. The widget
  // still works without it. Losing it must not take the page down.
  return degrade(read, {
    source: 'getAtlasSeo',
    message: 'getAtlasSeo failed; rendering the atlas without server content',
    // No key: a crawl walks up to SITEMAP_URL_CAP routes, so a site-wide 403
    // or 5xx is one event per kind, and the route rides in `extra`.
    subject: upstreamRoute,
    fallback: null,
    // Both: the request carries the normalized route, so an event naming
    // only the asked-for one cannot be matched to the failing URL.
    extra: {
      route: upstreamRoute,
      askedFor: options.route,
      locale: options.locale,
      target: target.kind,
    },
  })
}

/**
 * The most atlas URLs one sitemap carries.
 *
 * This bounds the document, not the Worker: `response.json()` has already
 * materialised every row by the time the cap applies. 50,000 URLs is the
 * sitemap spec's own per-file limit, and the margin leaves room for the
 * content half, which shares the file. Crossing the cap is reported rather
 * than silent — an unnoticed truncation is the whole of #123.
 */
export const SITEMAP_URL_CAP = 45_000

/**
 * Every atlas URL this site is the canonical home of. Ownership is resolved upstream:
 * `GET /api/atlas/sitemap` answers with the URLs the calling API key's client owns, so the
 * nearest-ancestor walk stays in its single implementation (#640, #650) and this Worker reads no
 * document it will discard (#123).
 *
 * The origin check is a guard, not the selection — it holds the sitemap to the host serving the
 * request, so a key whose client canonicalizes elsewhere cannot publish that site's URLs here.
 * Degrades to `[]` on any failure.
 *
 * @param origin - The origin serving the request, e.g. `https://wemeditate.com`
 */
export async function getAtlasSitemapUrls(origin: string): Promise<SitemapUrl[]> {
  const read = async () => {
    const body = await sahajCloudFetch<AtlasSitemapResponse>(
      '/api/atlas/sitemap',
      'getAtlasSitemapUrls',
      atlasApiKey(),
    )

    // A 200 whose shape drifted reads exactly like a client that owns no
    // subtree, so it would empty the atlas half with nothing logged. These
    // types are hand-mirrored, which is precisely what `pnpm types:cms`
    // cannot catch.
    if (!Array.isArray(body?.urls)) {
      throw new Error('getAtlasSitemapUrls: the response carried no urls array')
    }

    const rows = body.urls
    const owned = rows.filter(
      (row) => typeof row?.loc === 'string' && row.loc.startsWith(`${origin}/`),
    )

    // Upstream named URLs and the guard rejected every one: this key's
    // client canonicalizes to some other host. Left silent it is an empty
    // atlas section, which reads exactly like owning nothing.
    if (rows.length > 0 && owned.length === 0) {
      console.warn(`[getAtlasSitemapUrls] every URL is off-origin for ${origin}`)
      warnOnce(origin, 'getAtlasSitemapUrls dropped every URL as off-origin', {
        source: 'getAtlasSitemapUrls',
        extra: { origin, returned: rows.length, sample: rows[0]?.loc ?? null },
      })
    }

    if (owned.length > SITEMAP_URL_CAP) {
      console.warn(`[getAtlasSitemapUrls] ${owned.length} URLs truncated to ${SITEMAP_URL_CAP}`)
      warnOnce(origin, 'getAtlasSitemapUrls hit the sitemap cap; atlas URLs are truncated', {
        source: 'getAtlasSitemapUrls',
        extra: { origin, owned: owned.length, cap: SITEMAP_URL_CAP },
      })
    }

    // Upstream composes `webUrl` as `base + encodeURI(webPath)`, so these
    // arrive encoded. `encodeUrl` is the one spelling a `<loc>` of ours may
    // carry, and it leaves an already-encoded URL alone — so a hand-mirrored
    // field that ever arrives raw cannot reach the sitemap that way.
    return owned
      .slice(0, SITEMAP_URL_CAP)
      .map((row) => ({ loc: encodeUrl(row.loc), lastmod: row.lastmod ?? null }))
  }

  return degrade(() => withRetry(read, { reportFailure: false }), {
    source: 'getAtlasSitemapUrls',
    message: 'getAtlasSitemapUrls failed; sitemap omits atlas URLs',
    key: origin,
    fallback: [],
    extra: { origin },
  })
}
