/**
 * Proves the status-page link is the atom's anchor, not a hand-written one.
 *
 * `isSafeHttpUrl` at the call site still decides whether the link renders at
 * all — the atom would render the words inert, and an error page offering a
 * dead status link is worse than one offering none. What the atom owns is
 * what the link announces once it does render.
 */

import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { anchorFor } from '@/tests/_helpers/markup'
import { contrast } from '@/tests/_helpers/contrast'
import { ErrorType } from '@/lib/errors/error-type'
import { ERROR_MARKERS } from '@/tests/smoke/_helpers/preview'
import { ErrorFallback } from './ErrorFallback'

const STATUS_URL = 'https://status.example.com'

const render = (statusPageUrl: string) =>
  renderToStaticMarkup(
    <ErrorFallback
      error={new Error('upstream exploded')}
      errorType={ErrorType.SERVER}
      statusPageUrl={statusPageUrl}
    />,
  )

describe('<ErrorFallback> status-page link', () => {
  it('announces the new tab it opens', () => {
    const html = render(STATUS_URL)

    expect(anchorFor(html, STATUS_URL)).toContain('target="_blank"')
    expect(html).toContain('(opens in new tab)')
  })

  it('takes the atom’s focus ring and rel', () => {
    const anchor = anchorFor(render(STATUS_URL), STATUS_URL)

    expect(anchor).toContain('focus-ring')
    expect(anchor).toContain('rel="noopener noreferrer"')
  })

  it('renders no link at all for a scheme the call site refuses', () => {
    const html = render('javascript:alert(1)')

    expect(html).toContain('Service Temporarily Unavailable')
    expect(html).not.toContain('javascript:')
    expect(html).not.toContain('status page')
  })
})

// The guard in tests/guards/text-contrast reads one source line, so a way out's colour and the
// banner fill it sits on — named in two files — are measured here instead.
describe('<ErrorFallback> ways out', () => {
  // Reloading a page that is missing or refused returns the same error, so the first way out a
  // reader reaches must be the other one.
  it('offers the one that can help first', () => {
    const controls = (type: ErrorType) =>
      [
        ...renderToStaticMarkup(
          <ErrorFallback error={new Error('upstream exploded')} errorType={type} />,
        ).matchAll(/<(a|button)\b/g),
      ].map((m) => m[1])

    expect(controls(ErrorType.CLIENT)).toEqual(['a', 'button'])
    expect(controls(ErrorType.SERVER)).toEqual(['button', 'a'])
  })

  it('clears 4.5:1 on the banner each category paints', () => {
    for (const type of Object.values(ErrorType)) {
      const html = renderToStaticMarkup(
        <ErrorFallback error={new Error('upstream exploded')} errorType={type} />,
      )
      const fill = html.match(/ bg-([a-z]+-[a-z0-9]+)/)?.[1]
      const controls = [...html.matchAll(/<(?:a|button)[^>]*class="([^"]*)"/g)].map((m) => m[1])

      expect(controls.length, type).toBe(2)
      for (const classes of controls) {
        const text = classes.match(/(?:^|\s)text-((?:teal|gray|error)-[a-z0-9]+)(?=\s|$)/)?.[1]

        expect(text, classes).toBeDefined()
        expect(
          contrast(text as string, fill as string),
          `${text} on ${fill}`,
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})

describe('<ErrorFallback> error marker', () => {
  // The preview smoke suite tells an error page from a healthy one by this
  // attribute alone. Dropped or renamed, that suite would pass on a
  // completely broken preview, and no smoke run would say so.
  it('renders the marker the smoke suite matches, for every category', () => {
    for (const type of Object.values(ErrorType)) {
      const html = renderToStaticMarkup(
        <ErrorFallback error={new Error('upstream exploded')} errorType={type} />,
      )

      expect(
        ERROR_MARKERS.some((marker) => html.includes(marker)),
        type,
      ).toBe(true)
    }
  })
})
