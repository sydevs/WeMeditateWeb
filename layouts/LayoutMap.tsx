import { Header } from '@/components/organisms/Header'
import { useData } from 'vike-react/useData'
import type { WebConfig } from '@/types/sahajcloud'
import { SkipLink } from '@/components/atoms/SkipLink'
import { useSiteNav } from './useSiteNav'
import { MAIN_CONTENT_ID } from '@/lib/a11y/route-announcer'
import { useLocale } from '@/hooks/usePageContext'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'

/**
 * LayoutMap — chrome for the atlas at `/map`.
 *
 * The atlas owns the viewport, so this differs from LayoutChrome in three ways,
 * all of them consequences of that:
 *
 * - **The condensed header only.** The tall banner is chrome the page has no
 *   room to give away. The condensed nav already carries the logo and the
 *   "classes near me" link.
 * - **No footer.** The page does not scroll, so a footer below the fold would be
 *   unreachable rather than merely unused.
 * - **No content padding.** The map meets the chrome edge to edge, by design.
 *   LayoutChrome's `max-w-7xl mx-auto px-6 py-8` would frame it in whitespace.
 *
 * `h-dvh` and `flex-1 min-h-0` give `<main>` a definite height. This is what
 * lets the atlas element resolve `h-full` and opt into the widget's
 * contained map mode. This uses `dvh` rather than `vh`, so a mobile
 * browser's collapsing toolbar does not leave the map overflowing.
 *
 * The nav itself comes from `useSiteNav`, shared with LayoutChrome.
 */
export default function LayoutMap({ children }: { children: React.ReactNode }) {
  const data = useData<{ settings?: WebConfig }>()
  const settings = data?.settings

  // Same degradation as LayoutChrome: a SahajCloud-down render must not take the page
  // down with it. The atlas is client-rendered and works without our nav.
  if (!settings) {
    return <>{children}</>
  }

  return <MapChrome settings={settings}>{children}</MapChrome>
}

/**
 * Split from the export so `useSiteNav` is never called conditionally — the
 * settings guard above returns before any hook would run.
 */
function MapChrome({ settings, children }: { settings: WebConfig; children: React.ReactNode }) {
  const { navItems, actionLinkHref, actionLinkText, languages, socialLinks } = useSiteNav(settings)
  const locale = useLocale()

  // This route answers in every locale SahajCloud defines; every other route
  // 404s one the site does not offer. So on `/kn/map` the header's own links
  // resolve in English, or the logo and every nav item is a dead end. The
  // language list is unaffected — each option carries its own locale.
  const offered = (settings.availableLocales ?? []).includes(locale)
  const linkLocale = offered ? undefined : DEFAULT_LOCALE

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <SkipLink />

      <Header
        condensed
        actionLinkHref={actionLinkHref}
        actionLinkText={actionLinkText}
        languages={languages}
        linkLocale={linkLocale}
        logoHref="/"
        navItems={navItems}
        socialLinks={socialLinks}
      />

      {/* `tabIndex={-1}` makes this element focusable by script, without
          adding it to the tab order. See `lib/a11y/route-announcer.ts`. */}
      <main className="min-h-0 flex-1" id={MAIN_CONTENT_ID} tabIndex={-1}>
        {children}
      </main>
    </div>
  )
}
