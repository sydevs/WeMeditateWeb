import type { Config } from 'vike/types'
import vikePhoton from 'vike-photon/config'
import vikeReact from 'vike-react/config'
import Layout from '@/layouts/LayoutRoot.js'
// ⚠ The import attribute is load-bearing: Vike executes an import of a plain `.ts` file in a
// `+config.ts` while it resolves the config, where evaluating the translations module throws. A
// `.tsx` import is a pointer import by its extension alone, so `Layout` needs no attribute.
// https://vike.dev/config#pointer-imports
import {
  contentDescription,
  contentTitle,
} from '@/lib/seo/head-settings.js' with { type: 'vike:pointer' }
import { seoHeadHtml } from '@/lib/seo/head-html.js' with { type: 'vike:pointer' }

// Default config. Pages can override it.
// https://vike.dev/config

export default {
  // https://vike.dev/Layout
  Layout,

  // The site's <title> and description (https://vike.dev/head-tags): each reads the SEO document
  // the route's +data.ts built (lib/seo/content-seo.ts), falling back to the site's own name and
  // description in the URL's locale for a route that publishes none. `og:image` is no setting
  // here — it rides the route's Open Graph list, because `image` cannot see `pageContext.data`.
  title: contentTitle,
  description: contentDescription,

  // The rest of the head (https://vike.dev/headHtmlEnd), from the document the route's +data.ts
  // built (lib/seo/head-html.ts). ⚠ Declared here and nowhere else: `headHtmlEnd` is global as
  // well as cumulative, so a second declaration adds a second copy of the whole head to every
  // page of the site. Building the document is the opt-in, which keeps the embed routes bare.
  headHtmlEnd: seoHeadHtml,

  // https://vike.dev/passToClient — `translations` lets `useT()` resolve on hydration what the
  // server rendered; `locale` needs no entry, because Vike re-runs +onBeforeRoute in the browser.
  // `livePreview` carries the verdict and the scope, never the token: the browser must know it is
  // in a preview so the link guard mounts, and must not learn the credential.
  passToClient: ['translations', 'livePreview'],

  extends: [vikeReact, vikePhoton],
  port: 5173,

  // https://vike.dev/vike-photon
  photon: {
    server: '../server/entry.ts',
  },
} satisfies Config
