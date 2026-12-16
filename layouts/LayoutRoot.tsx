import './fonts.css'
import './style.css'
import './tailwind.css'
import * as Sentry from '@sentry/react'
import { ErrorFallback } from '@/components/molecules'
import { useLivePreviewLinkGuard } from '@/lib/live-preview/navigation'
import { TranslationsPreview } from '@/lib/live-preview/translations'
import { ROUTE_ANNOUNCER_ID } from '@/lib/a11y/route-announcer'

/**
 * The global layout for every route, the bare embed routes included: the global stylesheets, the
 * Sentry boundary, the route announcer (`lib/a11y/route-announcer.ts`), the live-preview link
 * guard (`lib/live-preview/navigation.ts`), which has nowhere else to attach now that preview is
 * no longer a route, and the translations preview session (`lib/live-preview/translations.tsx`),
 * so a translator's words reach the chrome too.
 *
 * It renders no site chrome. A route opts in by also setting `Layout: LayoutChrome`, which Vike
 * nests because the setting is cumulative. Chrome never turns on whether `settings` was fetched.
 */
export default function LayoutRoot({ children }: { children: React.ReactNode }) {
  // Behaviour, not markup: a hook rather than a component that returns `null`.
  // No banner goes with it — the panel sits inside the SahajCloud admin, whose own
  // chrome already says Live Preview, and a fixed bar would overlap the site
  // header and eat the top of a 375x667 meditation embed.
  useLivePreviewLinkGuard()

  return (
    <Sentry.ErrorBoundary
      fallback={({ error, resetError }) => (
        <ErrorFallback
          error={error as Error}
          resetError={resetError}
          showDetails={import.meta.env.DEV}
        />
      )}
      onError={(error, componentStack, eventId) => {
        console.error('[ErrorBoundary] Caught error:', { error, eventId })
      }}
    >
      <TranslationsPreview>{children}</TranslationsPreview>
      <div
        aria-atomic="true"
        aria-live="polite"
        className="sr-only"
        id={ROUTE_ANNOUNCER_ID}
        role="status"
      />
    </Sentry.ErrorBoundary>
  )
}
