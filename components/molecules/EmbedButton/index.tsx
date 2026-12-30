import React from 'react'
import { ClientOnly } from 'vike-react/ClientOnly'
import type { EmbedButtonProps } from './EmbedButton'

const EmbedButtonLazy = React.lazy(() =>
  import('./EmbedButton').then((mod) => ({ default: mod.EmbedButton })),
)

/**
 * The "Embed" button above a player. It opens a popover holding a ready-to-paste `<iframe>`
 * snippet for the content's embed route, with a Copy button that says "Copied!" for a moment.
 *
 * It reads `window.location.origin` and the Clipboard API, so the implementation loads in the
 * browser only, through `ClientOnly` and `React.lazy`, and renders nothing during SSR. It needs
 * no fallback: it is supplementary player chrome, not content.
 */
export function EmbedButton(props: EmbedButtonProps) {
  return (
    <ClientOnly fallback={null}>
      <EmbedButtonLazy {...props} />
    </ClientOnly>
  )
}

export type { EmbedButtonProps } from './EmbedButton'
