import { useData } from 'vike-react/useData'

import type { MeditationEmbedPageData } from './+data'
import { MeditationTemplate } from '@/components/templates'
import { toMeditationData } from '@/lib/content/records/meditation'
import { LivePreviewDocument } from '@/lib/live-preview/document'
import { useFrameEditorChannel } from '@/lib/live-preview/frame-editor'
import { sahajCloudOrigin, useDocumentPreviewActive } from '@/lib/live-preview/session'

/**
 * Meditation embed page (/meditations/:id/embed), for iframe embedding. Bare by construction: it
 * sets no Layout, and it hides the Embed button to avoid embed-in-embed. It is the one route
 * asking for the player's upsell line — an embed runs on someone else's page.
 *
 * ## It is also what the SahajCloud frame editor points at
 *
 * Two `postMessage` channels run here while a preview session is open, both gated on the
 * SahajCloud origin and both failing CLOSED when it is unset: `LivePreviewDocument`, Payload's
 * unsaved-edit stream, and `useFrameEditorChannel`, SahajCloud's seek channel, which is what lets
 * an editor click a frame thumbnail and read back the timestamp a new frame is written at.
 */
export function Page() {
  const { meditation: initialMeditation, musicTracks } = useData<MeditationEmbedPageData>()

  const previewingThisMeditation = useDocumentPreviewActive()
  // The frame channel is not Payload's, and not the document stream's to gate:
  // it is a hook on this page either way, enabled or inert.
  const { seekTo, onPlaybackTimeUpdate } = useFrameEditorChannel(
    previewingThisMeditation,
    sahajCloudOrigin(),
  )

  return (
    <LivePreviewDocument initialData={initialMeditation} slug="meditations">
      {(meditation) => (
        <MeditationTemplate
          embedded
          meditation={toMeditationData(meditation)}
          musicTracks={musicTracks}
          seekTo={seekTo}
          timeDisplay={previewingThisMeditation ? 'elapsed' : undefined}
          upsell="web"
          onPlaybackTimeUpdate={previewingThisMeditation ? onPlaybackTimeUpdate : undefined}
        />
      )}
    </LivePreviewDocument>
  )
}
