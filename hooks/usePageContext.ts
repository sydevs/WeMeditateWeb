/**
 * The component-side readers of `pageContext`, each stating the absent case the type hides:
 * the unit suite renders components bare, where `usePageContext()` is declared `PageContext`
 * and returns `undefined`. Storybook mounts the provider (`.storybook/preview.tsx`), as the two
 * SubtleSystem interaction specs do, so a story proves nothing about the suite.
 */

import { usePageContext } from 'vike-react/usePageContext'
import type { PageContext } from 'vike/types'
import { type Locale } from '@/types/sahajcloud'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'

/** `pageContext`, or `null` where there is none. */
export function useOptionalPageContext(): PageContext | null {
  // The `catch` keeps Storybook and the suite alive if vike-react ever throws
  // off-provider instead of returning `undefined`.
  try {
    return usePageContext() ?? null
  } catch {
    return null
  }
}

/** The current locale, for `Intl` formatters. Falls back to the default. */
export function useLocale(): Locale {
  return useOptionalPageContext()?.locale ?? DEFAULT_LOCALE
}

/**
 * The origin serving this render, or `null` where there is no request.
 *
 * Unlike the locale, this has no sensible default: a guessed origin names a
 * site we may not be. A consumer gets `null` and declines to answer instead.
 */
export function useOrigin(): string | null {
  return useOptionalPageContext()?.urlParsed?.origin ?? null
}
