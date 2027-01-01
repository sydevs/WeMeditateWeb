import { describe, expect, it } from 'vitest'
import { LOCALES, localeDirection, offeredOrDefault } from './locales'

describe('localeDirection', () => {
  it('reads Persian right-to-left, and every other locale left-to-right', () => {
    expect(LOCALES.filter((locale) => localeDirection(locale) === 'rtl')).toEqual(['fa'])
  })
})

describe('offeredOrDefault', () => {
  it('keeps a locale the site offers, and answers English for any other', () => {
    expect(offeredOrDefault('fr', ['en', 'fr'])).toBe('fr')
    expect(offeredOrDefault('de', ['en', 'fr'])).toBe('en')
  })
})
