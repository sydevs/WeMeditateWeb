import { describe, it, expect } from 'vitest'
import { servedLocale, DEFAULT_LOCALE } from './locales'

describe('servedLocale', () => {
  it('keeps a locale the site offers', () => {
    expect(servedLocale('fr', ['en', 'fr'])).toBe('fr')
  })

  it('falls back to English for a locale the site does not offer', () => {
    // Every route but `/{locale}/map` 404s one, so the address is a dead end.
    expect(servedLocale('it', ['en', 'fr'])).toBe(DEFAULT_LOCALE)
  })

  it('keeps the locale where the offered set is unknown', () => {
    // A route whose data carries no settings, and a bare unit render of `Link`.
    expect(servedLocale('it', undefined)).toBe('it')
  })
})
