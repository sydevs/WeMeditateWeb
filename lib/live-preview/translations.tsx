import { ready } from '@payloadcms/live-preview'
import type { PostProcessorModule } from 'i18next'
import {
  createContext,
  use,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'

import { useOptionalPageContext } from '@/hooks/usePageContext'
import { createT, pageContextStrings, type TFunction } from '@/lib/i18n/i18n'
import { WEB_TRANSLATIONS_SELECT } from '@/lib/i18n/web-translations'

import { sahajCloudOrigin, useLivePreviewState } from './session'
import {
  answerTranslationFocus,
  createTranslationHighlighter,
  markText,
} from './translation-preview'

/**
 * The SahajCloud `wm-web-translations` preview session: a translator's unsaved words on the real
 * page as they type, and an outline round the string whose row they focus.
 *
 * The server already rendered the page from the global's draft (`previewArgs` in
 * `server/live-preview.ts`). This adds Payload's handshake, after which the admin posts the whole
 * form on every change, and the invisible key marks the highlighter finds.
 *
 * ⚠ **Nothing is marked until the browser has hydrated.** The server HTML and the first client
 * render use the plain accessor, so they match. Marks are characters a `.length`, a comparison or
 * a `split` sees, so they exist only inside this session, never in server output.
 *
 * ⚠ **Every route's client entry holds this module**, because `useT` and `LayoutRoot` both import
 * it: the session, the mark codec and the highlighter add ~1.6 KB gzipped to the chunk every page
 * already loads. Lazy-loading `Session` would move them behind a `Suspense` boundary wrapping
 * every page, which is the worse trade at this size.
 */

const GLOBAL_SLUG = 'wm-web-translations'

const PreviewTContext = createContext<TFunction | null>(null)

/** The session's accessor, or `null` outside a translations preview. Read by `useT`. */
export function usePreviewT(): TFunction | null {
  return use(PreviewTContext)
}

/** Appends a string's key to it. A string only a screen reader speaks has no row to focus. */
export const keyMarks: PostProcessorModule = {
  type: 'postProcessor',
  name: 'translationKeyMark',
  process(value, _key, options) {
    const key = (options as { i18nResolved?: { usedKey?: string } }).i18nResolved?.usedKey

    if (typeof value !== 'string' || !key || key.includes('.a11y.')) return value

    return markText(value, key)
  },
}

/**
 * The posted form's strings laid over `base`. A blank one keeps the saved words underneath, and at
 * the top level only the tabs this site declares are read: the form also carries `id`, `_status`
 * and Payload's timestamps.
 */
export function overlayForm<T extends object>(base: T, form: unknown, top = true): T {
  if (!form || typeof form !== 'object') return base

  const out = { ...base } as Record<string, unknown>

  for (const [name, value] of Object.entries(form)) {
    if (top && !(name in WEB_TRANSLATIONS_SELECT)) continue

    if (typeof value === 'string') {
      if (value.trim()) out[name] = value
    } else if (value && typeof value === 'object') {
      const under = out[name]

      out[name] = overlayForm(under && typeof under === 'object' ? under : {}, value, false)
    }
  }

  return out as T
}

// `false` on the server and through hydration, `true` after: the first client render matches the
// server's, and the marks arrive on the render after it.
const subscribeToNothing = () => () => {}

type Incoming = { data?: unknown; globalSlug?: string; locale?: unknown; type?: string }

/** Opens the session under a `wm-web-translations` preview. Renders `children` alone otherwise. */
export function TranslationsPreview({ children }: { children: ReactNode }): ReactNode {
  const { active, scope } = useLivePreviewState()
  const serverURL = sahajCloudOrigin()

  if (!active || scope !== GLOBAL_SLUG || !serverURL) return children

  return <Session serverURL={serverURL}>{children}</Session>
}

function Session({ children, serverURL }: { children: ReactNode; serverURL: string }): ReactNode {
  const { locale, translations: saved } = pageContextStrings(useOptionalPageContext())
  const [form, setForm] = useState<unknown>(null)
  const hydrated = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  )

  useEffect(() => {
    const highlighter = createTranslationHighlighter(document)
    const owner: Window = window.opener ?? window.parent

    const onMessage = (event: MessageEvent<Incoming>) => {
      if (event.origin !== serverURL) return

      const message = event.data

      if (message?.type === 'payload-live-preview' && message.globalSlug === GLOBAL_SLUG) {
        // The panel's URL names the locale, so a message for another one is a tab mid-switch.
        if (message.locale === locale) setForm(message.data)

        return
      }

      const answer = answerTranslationFocus(message, highlighter)

      if (answer) owner.postMessage(answer, serverURL)
    }

    window.addEventListener('message', onMessage)
    ready({ serverURL })

    return () => {
      window.removeEventListener('message', onMessage)
      highlighter.focus(null)
    }
  }, [locale, serverURL])

  const t = useMemo(
    () => (hydrated ? createT(overlayForm(saved, form), locale, { postProcess: keyMarks }) : null),
    [form, hydrated, locale, saved],
  )

  return <PreviewTContext value={t}>{children}</PreviewTContext>
}
