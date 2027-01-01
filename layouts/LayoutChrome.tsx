import { useData } from 'vike-react/useData'
import type { WebConfig } from '@/lib/content/records/web-config'
import type { PageFields } from '@/lib/content/records/page'
import { SkipLink } from '@/components/atoms'
import { MAIN_CONTENT_ID } from '@/lib/a11y/route-announcer'
import { SiteFooter, SiteHeader } from './SiteMenu'
import { useSiteNav } from './useSiteNav'

interface RouteData {
  settings?: WebConfig
  page?: PageFields
}

/**
 * LayoutChrome — the site's menu and footer around page content.
 *
 * Opt-in: only routes that set `Layout: LayoutChrome` in their `+config.ts` get
 * it. It nests inside the global LayoutRoot, which owns the CSS and the
 * Sentry error boundary. Embed routes omit it entirely and render bare.
 *
 * It draws no design (see `SiteMenu.tsx`): a skip link, the menu, `<main>`, the
 * footer, in that order.
 */
export default function LayoutChrome({ children }: { children: React.ReactNode }) {
  const data = useData<RouteData>()
  const settings = data?.settings

  // The _error page carries no data, and SahajCloud can be unreachable, so render the content
  // with no chrome rather than crash on missing nav config.
  if (!settings) {
    return <>{children}</>
  }

  return (
    <Chrome currentSlug={data.page?.slug} settings={settings}>
      {children}
    </Chrome>
  )
}

/**
 * Split from the export so `useSiteNav` is never called conditionally.
 * LayoutMap splits the same way, for the same reason.
 */
function Chrome({
  currentSlug,
  settings,
  children,
}: {
  /** Absent on a route that is not a page (a meditation, a lecture). */
  currentSlug: string | undefined
  settings: WebConfig
  children: React.ReactNode
}) {
  const nav = useSiteNav(settings, currentSlug)

  return (
    <>
      <SkipLink />

      <SiteHeader nav={nav} />

      {/* `tabIndex={-1}` makes this element focusable by script, without
          adding it to the tab order. This is what lets the route announcer
          move focus here after a client-side navigation.
          See `lib/a11y/route-announcer.ts`. */}
      <main id={MAIN_CONTENT_ID} tabIndex={-1}>
        {children}
      </main>

      <SiteFooter nav={nav} year={new Date().getFullYear()} />
    </>
  )
}
