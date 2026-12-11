import { Suspense } from 'react'
import type { GlobalProvider } from '@ladle/react'
import { VikeReactProviderPageContext } from 'vike-react/usePageContext'
import type { PageContext } from 'vike/types'
import { EN_TRANSLATIONS } from '@/lib/i18n/i18n'
import '@/layouts/fonts.css'
import '@/layouts/style.css'
import '@/layouts/tailwind.css'
import './story-overrides.css'

// Ladle is not a Vike app. It has no runtime `pageContext` from vike-react and
// no app-root <Suspense> boundary. Components that call `usePageContext()`, or
// use the `ClientOnly` + `React.lazy` pattern (the VideoPlayer wrapper), need
// both. Without them, `ClientOnly` throws on
// `pageContext.isClientSide`, and a lazy child suspends with no boundary.
// This code supplies a minimal client-side pageContext and a Suspense
// boundary, to mirror what Vike provides at runtime.
// `translations` is what `useT()` reads. Ladle has no SahajCloud, so stories render
// the declared English — the same fixture the unit suite uses.
const ladlePageContext = {
  isClientSide: true,
  locale: 'en',
  urlPathname: '/index',
  translations: EN_TRANSLATIONS,
} as unknown as PageContext

export const Provider: GlobalProvider = ({ children }) => (
  <VikeReactProviderPageContext pageContext={ladlePageContext}>
    <Suspense fallback={null}>{children}</Suspense>
  </VikeReactProviderPageContext>
)
