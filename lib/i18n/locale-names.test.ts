import { describe, expect, it } from 'vitest'
import { languageName, localeEndonym } from './locale-names'

describe('languageName', () => {
  it('names a language in the locale it is given', () => {
    expect(languageName('de', 'en')).toBe('German')
    expect(languageName('de', 'fr')).toBe('allemand')
  })

  it('answers a malformed code with the code itself', () => {
    expect(languageName('not a code', 'en')).toBe('not a code')
  })
})

describe('localeEndonym', () => {
  it('names a language in itself, capitalised', () => {
    expect(localeEndonym('fr')).toBe('Français')
    expect(localeEndonym('tr')).toBe('Türkçe')
  })
})
