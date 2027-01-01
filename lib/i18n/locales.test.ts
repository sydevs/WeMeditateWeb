import { describe, expect, it } from 'vitest'
import { LOCALES, localeDirection, offeredOrDefault } from './locales'

/** What the runtime says, from the accessor or the older getter TypeScript does not yet declare. */
function intlDirection(code: string): string | undefined {
  const locale = new Intl.Locale(code) as Intl.Locale & {
    getTextInfo?: () => { direction: string }
    textInfo?: { direction: string }
  }

  return (locale.getTextInfo?.() ?? locale.textInfo)?.direction
}

describe('localeDirection', () => {
  it.each(LOCALES)('reads %s the way the platform does', (locale) => {
    expect(localeDirection(locale)).toBe(intlDirection(locale))
  })
})

describe('offeredOrDefault', () => {
  it('keeps a locale the site offers, and answers English for any other', () => {
    expect(offeredOrDefault('fr', ['en', 'fr'])).toBe('fr')
    expect(offeredOrDefault('de', ['en', 'fr'])).toBe('en')
  })
})
