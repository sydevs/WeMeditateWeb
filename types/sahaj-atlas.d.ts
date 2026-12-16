/**
 * The `<sahaj-atlas>` custom element, declared so the `/map` routes can server-render their
 * content as its children. The loader adopts an element already on the page and marks it claimed
 * rather than inserting its own, so a crawler, a scraper and a no-JS visitor read the rendered
 * content in the real document, and `createRoot` replaces those children where JavaScript runs.
 *
 * The tag name is a published contract in SahajAtlasWeb's `docs/embedding.md`. It takes no
 * attributes: every setting rides on the loader's script URL.
 */

import type React from 'react'

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'sahaj-atlas': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>
    }
  }
}

export {}
