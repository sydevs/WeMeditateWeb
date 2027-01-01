import type { PageContextServer } from 'vike/types'
import { loadMeditation } from '@/pages/meditations/[id]/_meditation'

export type MeditationEmbedPageData = Awaited<ReturnType<typeof data>>

/**
 * Meditation embed route (/meditations/:id/embed). It inherits only the
 * global LayoutRoot, not LayoutChrome. Unlike the full route, it does not
 * fetch WeMeditateWebSettings. There is no nav to populate.
 */
export async function data(pageContext: PageContextServer) {
  return loadMeditation(pageContext)
}
