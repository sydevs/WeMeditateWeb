import { Suspense } from 'react'
import type { GlobalProvider } from '@ladle/react'
import { VikeReactProviderPageContext } from 'vike-react/usePageContext'
import type { PageContext } from 'vike/types'
import { EN_TRANSLATIONS } from '@/lib/i18n/i18n'
import '@/layouts/fonts.css'
import '@/layouts/style.css'
import '@/layouts/tailwind.css'

// Ladle is not a Vike app, so nothing supplies these: `ClientOnly` throws without
// `isClientSide`, and the `React.lazy` wrapper suspends with no app-root boundary.
const ladlePageContext = {
  isClientSide: true,
  locale: 'en',
  urlPathname: '/index',
  // Ladle has no SahajCloud, so stories render the declared English `useT()` falls back to.
  translations: EN_TRANSLATIONS,
} as unknown as PageContext

export const Provider: GlobalProvider = ({ children }) => (
  <VikeReactProviderPageContext pageContext={ladlePageContext}>
    <Suspense fallback={null}>{children}</Suspense>
  </VikeReactProviderPageContext>
)
