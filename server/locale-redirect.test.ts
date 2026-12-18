import { describe, it, expect } from 'vitest'
import { localeRedirectUrl } from './locale-redirect'

/** Vike's `urlParsed.href` on the Worker: `urlOriginal` is `request.url`, which is absolute. */
const at = (href: string) => ({ urlParsed: { href } }) as never

describe('localeRedirectUrl', () => {
  it('spells the path in the locale and keeps the whole query string', () => {
    expect(
      localeRedirectUrl(at('https://wemeditate.com/about?utm_source=x&a=b'), 'it', '/about'),
    ).toBe('https://wemeditate.com/it/about?utm_source=x&a=b')
    expect(localeRedirectUrl(at('https://wemeditate.com/it/about?a=b'), 'en', '/about')).toBe(
      'https://wemeditate.com/about?a=b',
    )
  })

  it('stays on the request’s origin for a path with a doubled slash', () => {
    // `matchPageRoute` drops empty segments, so `/it//evil.com/about` reaches a page with this
    // path. The origin in `href` is what keeps the redirect from being protocol-relative.
    expect(
      localeRedirectUrl(
        at('https://wemeditate.com/it//evil.com/about?x=1'),
        'en',
        '//evil.com/about',
      ),
    ).toBe('https://wemeditate.com//evil.com/about?x=1')
  })
})
