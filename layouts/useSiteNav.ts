/**
 * The site's navigation, built from the SahajCloud config.
 *
 * One builder, so LayoutChrome and LayoutMap render the same menu and cannot
 * drift. It draws nothing: each layout prints these lists as plain links, and
 * the redesign decides what a menu looks like.
 */

import { useOptionalPageContext } from '@/hooks/usePageContext'
import type { Locale, NavPage, WebConfig } from '@/types/sahajcloud'
import { localeEndonym } from '@/lib/i18n/locale-names'
import { documentHref } from '@/lib/urls/document-routes'

/** One menu entry. `href` carries no locale prefix: `Link` adds it. */
export interface SiteNavLink {
  label: string
  href: string
  /** True for the page being read, so the link can say so (`aria-current`). */
  current: boolean
}

/** One offered language, linking to the current page in that language. */
interface SiteNavLanguage {
  code: Locale
  /** The language's own name for itself. */
  label: string
  /** The current path WITHOUT a locale prefix: `Link` adds the one for `code`. */
  href: string
}

export interface SiteNav {
  /** The top-level pages. */
  featured: SiteNavLink[]
  /** The pages grouped under "About Meditation". */
  knowledge: SiteNavLink[]
  /** The footer's information pages. */
  info: SiteNavLink[]
  /** The "classes near me" link, when a class page is configured. */
  action: SiteNavLink | null
  /** The locales the site offers. */
  languages: SiteNavLanguage[]
}

/**
 * Build the menu lists.
 *
 * A page SahajCloud has not published in this locale never reaches here:
 * `partitionPublishedPages` drops it from `settings` (server/sahajcloud), which
 * is what hides a link that would 404. A missing group degrades to an empty
 * list, so an incomplete config never takes the page down.
 *
 * @param settings - The SahajCloud web config
 * @param currentSlug - Slug of the page being read, to mark its own link
 */
export function useSiteNav(settings: WebConfig, currentSlug?: string): SiteNav {
  // Falls back because the unit suite renders this hook with no Vike provider.
  const urlPathname = useOptionalPageContext()?.urlPathname ?? '/'

  const toLink = (page: NavPage): SiteNavLink[] => {
    const href = documentHref('pages', page)

    // A page with no address is left out rather than pointed at the home page.
    return href ? [{ label: page.title, href, current: page.slug === currentSlug }] : []
  }

  const classPage = (settings.classPages ?? [])[0]

  // Each language links to the current page, not to its locale's home page. `Link` spells each
  // href through `lib/urls/urls.ts`, and so does the hreflang cluster, so the two agree on
  // spelling. They disagree on WHICH locales they name: this list is every locale the site offers,
  // the cluster only those the page is published in. An entry for a locale the page is not
  // published in is no dead link: `pages/[slug]/+data.ts` answers it with a 302 to the English
  // page, and the lecture and meditation routes settle the same way (server/AGENTS.md).
  const languages = (settings.availableLocales ?? []).map((code) => ({
    code,
    label: localeEndonym(code),
    href: urlPathname,
  }))

  return {
    featured: (settings.featuredPages ?? []).flatMap(toLink),
    knowledge: (settings.knowledgePages ?? []).flatMap(toLink),
    info: (settings.infoPages ?? []).flatMap(toLink),
    action: (classPage && toLink(classPage)[0]) ?? null,
    languages,
  }
}
