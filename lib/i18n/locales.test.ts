import { describe, expect, it } from 'vitest'
import { LOCALES, localeDirection, parseLocale } from './locales'

describe('localeDirection', () => {
  it('reads Persian right-to-left, and every other locale left-to-right', () => {
    expect(LOCALES.filter((locale) => localeDirection(locale) === 'rtl')).toEqual(['fa'])
  })
})

describe('parseLocale', () => {
  it('keeps a locale SahajCloud defines, and answers English for anything else', () => {
    expect(parseLocale('de')).toBe('de')
    expect(parseLocale('xx')).toBe('en')
    expect(parseLocale(undefined)).toBe('en')
  })

  it('narrows to the offered locales where it is given them', () => {
    expect(parseLocale('fr', ['en', 'fr'])).toBe('fr')
    expect(parseLocale('de', ['en', 'fr'])).toBe('en')
  })
})
