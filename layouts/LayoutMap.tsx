import { useData } from 'vike-react/useData'
import type { WebConfig } from '@/types/sahajcloud'
import { SkipLink } from '@/components/atoms/SkipLink'
import { MAIN_CONTENT_ID } from '@/lib/a11y/route-announcer'
import { SiteHeader } from './SiteMenu'
import { useSiteNav } from './useSiteNav'

/**
 * LayoutMap — chrome for the atlas at `/map`.
 *
 * The atlas owns the viewport, so this differs from LayoutChrome in two ways,
 * both of them consequences of that:
 *
 * - **No footer.** The page does not scroll, so a footer below the fold would be
 *   unreachable rather than merely unused.
 * - **A definite height.** `h-dvh` and `flex-1 min-h-0` give `<main>` one, which
 *   is what lets the atlas element resolve `h-full` and opt into the widget's
 *   contained map mode. This uses `dvh` rather than `vh`, so a mobile
 *   browser's collapsing toolbar does not leave the map overflowing. These
 *   classes are the widget's sizing contract, not design.
 *
 * The menu itself comes from `useSiteNav`, shared with LayoutChrome.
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
  const nav = useSiteNav(settings)

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <SkipLink />

      <SiteHeader nav={nav} />

      {/* `tabIndex={-1}` makes this element focusable by script, without
          adding it to the tab order. See `lib/a11y/route-announcer.ts`. */}
      <main className="min-h-0 flex-1" id={MAIN_CONTENT_ID} tabIndex={-1}>
        {children}
      </main>
    </div>
  )
}
