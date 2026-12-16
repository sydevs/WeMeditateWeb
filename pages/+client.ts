/**
 * The client entry. Its first act is to take the live-preview token out of `location.href`,
 * before anything in the page can read it.
 *
 * ⚠ **The guarantee is not this file's line order.** Each reader owns its own precondition:
 * `sentryBrowserConfig` scrubs before it initialises Sentry, and `pages/+Head.tsx` omits the
 * analytics script entirely under a preview. The call below is still the one not to delete — it
 * scrubs where Sentry is not what reads the URL, and it early-returns on a URL with no token.
 */

import { scrubTokenFromLocation } from '@/lib/live-preview/token-url'
import { sentryBrowserConfig } from '@/lib/sentry/browser-config'

scrubTokenFromLocation()
sentryBrowserConfig()
