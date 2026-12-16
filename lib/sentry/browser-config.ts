import * as Sentry from '@sentry/react'

import { sentryDataCollection } from './data-collection'
import { scrubTokenFromLocation } from '@/lib/live-preview/token-url'

export const sentryBrowserConfig = () => {
  // ⚠ **First statement, and deliberately outside the PROD check.** Sentry records request URLs
  // and a navigation trail, so it must never initialise while the live-preview token is still in
  // `location.href`. Stating the precondition here is what makes it structural.

  // It is also why there is no `beforeSend` or `beforeBreadcrumb`: with the scrub guaranteed
  // above, Sentry starts against an already-clean URL and neither hook has anything to find.
  scrubTokenFromLocation()

  import.meta.env.PROD === true &&
    Sentry.init({
      dsn: import.meta.env.PUBLIC__SENTRY_DSN,
      environment: 'production-frontend',
      dataCollection: sentryDataCollection,
      integrations: [Sentry.replayIntegration()],
      tracesSampleRate: 1.0,
      tracePropagationTargets: [/^\//],
      replaysSessionSampleRate: 0.1,
      replaysOnErrorSampleRate: 1.0,
    })
}
