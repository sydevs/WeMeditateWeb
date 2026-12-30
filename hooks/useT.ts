/**
 * `useT`, the component-side translation accessor.
 *
 * `pages/+onBeforeRender.ts` fills `translations` from SahajCloud and
 * `passToClient` carries them into the browser. Outside a Vike app — Storybook, a
 * unit test rendering a component bare — there is none, so this falls back to
 * the declared English, which `pageContextT` applies.
 *
 * The other `pageContext` readers live in `hooks/usePageContext.ts`.
 */

import { pageContextT, type TFunction } from '@/lib/i18n/i18n'
import { usePreviewT } from '@/lib/live-preview/translations'
import { useOptionalPageContext } from './usePageContext'

/** Inside a `wm-web-translations` preview, the session's accessor wins (`TranslationsPreview`). */
export function useT(): TFunction {
  const pageContext = useOptionalPageContext()

  return usePreviewT() ?? pageContextT(pageContext)
}
