/**
 * How this site spells a URL: which locale a path is served in, the locale-free path, and the
 * absolute URL a given locale serves that path at.
 *
 * These rules belong to routing, not to any one consumer. The footer's language
 * links (`layouts/useSiteNav.ts`), the canonical (`lib/seo/content-seo.ts`) and the `hreflang` cluster
 * (`lib/seo/hreflang.ts`) all need the same answer, so they read it from here rather than each
 * restating the routing rule. Nothing here does I/O.
 */

import type { Locale } from '@/types/sahajcloud'
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n/locales'

/** What a path's leading segment says about the locale. */
export interface PathLocale {
  locale: Locale
  /** The path with the prefix removed, in the `/index` spelling of `/`. */
  pathWithoutLocale: string
  /** Whether a prefix was there to remove. `/about` and `/en/about` agree on
   * everything above, and only the second one 301s. */
  prefixed: boolean
  /** Whether the path spelled `/index` itself. Only a request can: a bare root
   * is given that spelling here, and `+onBeforeRoute` 301s a request away. */
  requestedIndex: boolean
}

/** The routing spelling of a home page, which is never a URL. */
const INDEX_PATH = /^\/index\/?$/

/** The shape of a path segment that may name a locale, `fr` or `pt-BR`, as a pattern's source. */
export const LOCALE_SEGMENT = '[a-z]{2}(?:-[A-Z]{2})?'

const LOCALE_PREFIX = new RegExp(`^/(${LOCALE_SEGMENT})(?:/(.*))?$`)

/** Where a path stops and a slash becomes content rather than a separator. */
const HAS_QUERY_OR_HASH = /[?#]/

/**
 * The locale a path is served in, and the path underneath it.
 *
 * `+onBeforeRoute` reads it on the nominal path and `+onCreatePageContext` on
 * the error page, which Vike renders without re-routing. One function is what
 * keeps a 404 in the language of the URL that produced it.
 */
export function localeFromPath(pathname: string): PathLocale {
  const match = pathname.match(LOCALE_PREFIX)

  // A segment shaped like a locale but not one SahajCloud defines is a normal
  // path segment, not a locale. `/status/` must reach the Pages route, not
  // become locale `st`. An unknown code then 404s naturally, through the
  // route it really matched.
  if (match && isLocale(match[1])) {
    const underneath = match[2] ? `/${match[2]}` : ''

    return {
      locale: match[1],
      pathWithoutLocale: underneath || '/index',
      prefixed: true,
      requestedIndex: INDEX_PATH.test(underneath),
    }
  }

  return {
    locale: DEFAULT_LOCALE,
    pathWithoutLocale: pathname === '/' ? '/index' : pathname,
    prefixed: false,
    requestedIndex: INDEX_PATH.test(pathname),
  }
}

/**
 * True if the URL parses and uses an http(s) scheme.
 *
 * ⚠ **A gate on a URL this site did not author itself**, and the strictest of the three: it admits
 * nothing but http(s), so a configured `javascript:` or `data:` value cannot run in our origin.
 * Reach for it where the URL must be absolute — an `href` takes {@link isSafeLinkHref} instead.
 * Its callers are the status-page link, an authored form's redirect, which reaches
 * `window.location.href`, and everything the atlas sends
 * (`pages/map/_components/AtlasContent.tsx`).
 */
export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url)

    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * The URL to put inside a CSS `url("…")`, or `null` for one that may not go there.
 *
 * ⚠ **A `"` closes that string and a `\` escapes the quote that would close it**, and React
 * escapes a `style` value for HTML only, so the HTML parser hands both back to the CSS parser as
 * themselves. `new URL` leaves a `"` in the authority and a `\` in the query and fragment, so the
 * check reads the serialised string rather than the input. SahajCloud leaves an upload's extension
 * unsanitised, so either really can reach an upload's `url`.
 *
 * It takes an absolute URL, as {@link isSafeHttpUrl} does: percent-encoding a site path that may
 * already be encoded is how `%20` becomes `%2520`.
 */
export function cssUrl(url: string): string | null {
  if (!isSafeHttpUrl(url)) {
    return null
  }

  const href = new URL(url).href

  return href.includes('"') || href.includes('\\') ? null : href
}

/**
 * True if the URL is safe to navigate the browser to: an http(s) URL, or a root-relative path on
 * this site — wider than {@link isSafeHttpUrl} by exactly the editor's most likely case, since
 * `new URL` alone cannot parse `/thank-you`.
 *
 * ⚠ **This gates the scheme, not the destination.** An editor may send a visitor to another site,
 * so an off-site URL passes, but by its own spelling: {@link isSitePath} decides what counts as a
 * path, so `//host` reads as the origin it names.
 *
 * `/\host`, which browsers fold to `//host`, still reads as a path. That is
 * {@link isSitePath}'s limit, not a second view of one here.
 */
export function isSafeNavigationUrl(url: string): boolean {
  // `isSitePath` decides what counts as a path for all three gates, so `isSafeLinkHref` cannot
  // answer the same string differently.
  return isSitePath(url) || isSafeHttpUrl(url)
}

/** The schemes a link on this site may carry. */
const LINK_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:'])

/**
 * True if the href is one the `Link` atom may render.
 *
 * ⚠ **The gate on every href the site did not author**, and the widest of the three: an editor's
 * link legitimately spells a site path, a bare `#anchor`, `mailto:` or `tel:`, all of which the
 * other two reject. `Link` is where every such href converges, so this is what keeps a configured
 * `javascript:` or `data:` value out of an `href` in our origin. A scheme is the whole test.
 *
 * Two spellings fall outside the allowlist on purpose: a protocol-relative `//host`, whose plain
 * `https://` spelling is already allowed, and an empty href, which reloads the current page.
 */
export function isSafeLinkHref(href: string): boolean {
  if (href.startsWith('#') || isSitePath(href)) {
    return true
  }

  // Refused ahead of the parse because `new URL` answers both by throwing, and
  // a caught `TypeError` carries a captured stack trace — some twenty times
  // the cost of rendering the whole link. An unset SahajCloud field arrives
  // here as `''`, which `Playlist` and `AudioPlayer` hand over per track.
  if (href === '' || href.startsWith('//')) {
    return false
  }

  try {
    return LINK_SCHEMES.has(new URL(href).protocol)
  } catch {
    return false
  }
}

/**
 * The locale-free path, in the spelling the URL builders below expect.
 *
 * `+onBeforeRoute` rewrites `/` to `/index` before routing, and
 * `pageContext.urlPathname` carries that spelling through to the render.
 * `/index` is not a URL anyone should be pointed at. A trailing slash goes
 * too, so `/about/` and `/about` are not two URLs each claiming to be the
 * other's canonical.
 */
export function normalizeContentPath(pathname: string | null | undefined): string {
  if (!pathname || INDEX_PATH.test(pathname)) {
    return '/'
  }

  return pathname.replace(/\/+$/, '') || '/'
}

/**
 * Percent-encodes what a URL may not carry raw: every character outside printable ASCII, and
 * nothing else. Vike hands a route its pathname decoded and SahajCloud's `webPath` is raw Unicode,
 * while a canonical, an `hreflang` href and a sitemap `<loc>` must be encoded. Idempotent, and
 * reserved characters are left as written, so it is safe on a whole URL.
 *
 * A replace, not `new URL(url).href`: that throws on a malformed URL and resolves `..`, and
 * `lib/atlas/seo.ts` hands this an upstream canonical it must pass through.
 */
export function encodeUrl(url: string): string {
  return url.replace(/[^\x21-\x7e]/gu, encodeURIComponent)
}

/**
 * Whether an href is a path on this site, and so ours to locale-prefix.
 *
 * A protocol-relative `//cdn.example.com` is another origin despite the
 * leading slash, and `mailto:`, `tel:` and a bare relative `about` are not
 * paths at all. Every one of them becomes nonsense with a locale glued on.
 */
export function isSitePath(href: string): boolean {
  return href.startsWith('/') && !href.startsWith('//')
}

/**
 * The path underneath an absolute URL, when that URL is on this origin. A caller holding a URL it
 * did not build — an upstream canonical, most of all — gets back either a path it may
 * locale-prefix or `null`, and never compares origins itself; `null` covers an unknown `origin`
 * too, as outside a Vike app.
 *
 * The path comes back in `normalizeContentPath`'s spelling, so it meets {@link localePath}'s
 * precondition either way. The query and fragment survive: they name a different document.
 */
export function sitePathFromUrl(url: string, origin: string | null | undefined): string | null {
  if (!origin) {
    return null
  }

  try {
    const parsed = new URL(url)

    // {@link isSafeHttpUrl}'s test, on the URL already parsed. Comparing
    // origins would reject another scheme anyway, but only incidentally,
    // and this is not a gate to leave resting on an accident.
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null
    }

    if (parsed.origin !== origin) {
      return null
    }

    const path = `${normalizeContentPath(parsed.pathname)}${parsed.search}${parsed.hash}`

    // ⚠ `https://wemeditate.com//evil.com` is same-origin yet reads as a
    // host, and every caller hands this result to something trusting a path.
    return isSitePath(path) ? path : null
  } catch {
    return null
  }
}

/**
 * The path a locale serves an already-normalized path at, origin-relative.
 *
 * English is served bare, because `+onBeforeRoute` 301s `/en/x` to `/x`.
 * Advertising `/en/x` would advertise a redirect, which is the one thing a
 * canonical must never be.
 *
 * Pass a path from `normalizeContentPath`. This does not re-normalize, and it
 * prefixes whatever it is given, so a caller holding arbitrary hrefs calls
 * {@link localeHref} instead.
 */
export function localePath(locale: Locale, path: string): string {
  if (locale === DEFAULT_LOCALE) {
    return path
  }

  // `/fr` rather than `/fr/`: `+onBeforeRoute`'s pattern matches a bare
  // prefix and resolves it to the home page.
  return path === '/' ? `/${locale}` : `/${locale}${path}`
}

/**
 * The absolute URL a locale serves an already-normalized path at, percent-encoded.
 *
 * `path` arrives decoded (Vike's `urlPathname`, a CMS slug), and a URL that
 * leaves the site in HTML or XML must not be: this is where the canonical, the
 * `hreflang` cluster and the sitemap get their encoding. See {@link encodeUrl}.
 */
export function localeUrl(origin: string, locale: Locale, path: string): string {
  return encodeUrl(`${origin}${localePath(locale, path)}`)
}

/**
 * `href` with its path swapped for `path` in `locale`, for a redirect: the query string and the
 * hash ride along, so a `?utm_source` survives the hop, and live preview's credential too. `path`
 * arrives as Vike's `urlPathname` has it: `/index` for the front page, and decoded, which a
 * `Location` header cannot carry, so the platform `URL` encodes it.
 *
 * ⚠ Always a path, never an absolute URL: Vike's client router makes a full page load of a target
 * that does not start `/`. Nor does it ever start `//`, which would name a host.
 */
export function localeRedirectUrl(href: string, locale: Locale, path: string): string {
  // The base only lets the bare path Vike's client router sends parse. Its host never reaches the
  // answer.
  const url = new URL(href, 'http://localhost')

  url.pathname = localePath(locale, normalizeContentPath(path))

  return `${url.pathname.replace(/^\/{2,}/, '/')}${url.search}${url.hash}`
}

/**
 * The absolute URL for an href a component or an editor wrote — {@link localeUrl}
 * for a caller that cannot promise {@link localePath}'s already-normalized input.
 *
 * The embed snippet, a content-index card's `ItemList` entry and anything else
 * that has to name a page of ours in full read the answer here rather than
 * gluing an origin onto {@link localeHref} themselves.
 *
 * ⚠ Only a path of ours takes the origin. An off-site URL already names its
 * own, and prefixing it would produce `https://ourshttps://theirs`.
 */
export function absoluteHref(origin: string, locale: Locale, href: string): string {
  return isSitePath(href)
    ? encodeUrl(`${origin}${localeHref(locale, href)}`)
    : localeHref(locale, href)
}

/**
 * The href to render for whatever a component or an editor wrote — the one entry point for a
 * caller that cannot promise `localePath`'s already-normalized input.
 *
 * ⚠ **`isSitePath` reads the href as written.** Classify first, transform second:
 * `normalizeContentPath('')` is `/`, so normalizing ahead of the guard would turn an unset href
 * into a link to the home page. Only the path is normalized, because a slash inside a query or a
 * fragment is content.
 */
export function localeHref(locale: Locale, href: string): string {
  if (!isSitePath(href)) {
    return href
  }

  const suffixAt = href.search(HAS_QUERY_OR_HASH)
  const path = suffixAt === -1 ? href : href.slice(0, suffixAt)
  const suffix = suffixAt === -1 ? '' : href.slice(suffixAt)

  return localePath(locale, normalizeContentPath(path)) + suffix
}
