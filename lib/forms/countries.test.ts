import { describe, expect, it } from 'vitest'
import type { Locale } from '@/types/sahajcloud'
import { countryOptions } from './countries'

const labelOf = (locale: Locale, code: string) =>
  countryOptions(locale).find(({ value }) => value === code)?.label

describe('countryOptions', () => {
  it('names each country in the locale it is given', () => {
    expect(labelOf('en', 'DE')).toBe('Germany')
    expect(labelOf('fr', 'DE')).toBe('Allemagne')
  })

  it('offers every ISO code once, each with a name', () => {
    const options = countryOptions('en')

    expect(new Set(options.map(({ value }) => value)).size).toBe(249)
    expect(options.filter(({ value, label }) => label === value)).toEqual([])
  })

  it('sorts by name in that language, so an accented initial sits with its letter', () => {
    const labels = countryOptions('fr').map(({ label }) => label)

    // By code point, "États-Unis" would come last.
    expect(labels.indexOf('États-Unis')).toBeLessThan(labels.indexOf('France'))
  })
})
