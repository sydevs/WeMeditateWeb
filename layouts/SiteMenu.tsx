/**
 * The site's menus as plain lists of links: no design, by decision.
 *
 * The current design was removed ahead of a redesign (#404). Until that lands,
 * a page carries its menu, its footer links and its languages as unstyled
 * semantic HTML, so every address the configuration names stays reachable and
 * the redesign starts from markup that claims nothing about how it looks.
 *
 * Every link goes through the `Link` atom, which adds the locale prefix and
 * gates the scheme (`tests/guards/bare-anchors.test.ts`).
 */

import { useId } from 'react'
import { Link } from '@/components/atoms'
import { useT } from '@/hooks/useT'
import type { SiteNav, SiteNavLink } from './useSiteNav'

function MenuItems({ links }: { links: SiteNavLink[] }) {
  return links.map((link) => (
    <li key={link.href}>
      <Link aria-current={link.current ? 'page' : undefined} href={link.href} variant="unstyled">
        {link.label}
      </Link>
    </li>
  ))
}

/**
 * The main menu: the home link, the top-level pages, the pages grouped under
 * "About Meditation", and the "classes near me" link.
 */
export function SiteHeader({ nav }: { nav: SiteNav }) {
  const t = useT()

  return (
    <header>
      <nav aria-label={t('common.a11y.primary_navigation')}>
        <ul role="list">
          <li>
            <Link href="/" variant="unstyled">
              {t('common.general.site_title')}
            </Link>
          </li>
          <MenuItems links={nav.featured} />
          {nav.knowledge.length > 0 ? (
            <li>
              {t('navigation.about_meditation')}
              <ul role="list">
                <MenuItems links={nav.knowledge} />
              </ul>
            </li>
          ) : null}
          <MenuItems links={nav.action ? [nav.action] : []} />
        </ul>
      </nav>
    </header>
  )
}

/**
 * The footer: the information pages, the offered languages, the copyright line.
 *
 * Each language links to the current page in that language. Where the page is
 * not published there, the link 404s today; the English fallback is #406.
 */
export function SiteFooter({ nav, year }: { nav: SiteNav; year: number }) {
  const t = useT()
  const infoHeadingId = useId()
  const languagesHeadingId = useId()

  return (
    <footer>
      {nav.info.length > 0 ? (
        <nav aria-labelledby={infoHeadingId}>
          <h2 id={infoHeadingId}>{t('footer.info')}</h2>
          <ul role="list">
            <MenuItems links={nav.info} />
          </ul>
        </nav>
      ) : null}

      {nav.languages.length > 0 ? (
        <nav aria-labelledby={languagesHeadingId}>
          <h2 id={languagesHeadingId}>{t('footer.languages')}</h2>
          <ul role="list">
            {nav.languages.map((language) => (
              <li key={language.code}>
                <Link
                  href={language.href}
                  hrefLang={language.code}
                  lang={language.code}
                  locale={language.code}
                  variant="unstyled"
                >
                  {language.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <p>{t('footer.copyright', { year })}</p>
    </footer>
  )
}
