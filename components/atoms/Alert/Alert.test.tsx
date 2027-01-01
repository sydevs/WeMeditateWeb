import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { textOnFills } from '@/tests/_helpers/contrast'
import { Alert } from './Alert'

describe('<Alert>', () => {
  it('interrupts a screen reader for a failure only', () => {
    expect(renderToStaticMarkup(<Alert description="x" status="failure" />)).toContain(
      'role="alert"',
    )

    for (const status of ['success', 'notice'] as const) {
      const html = renderToStaticMarkup(<Alert description="x" status={status} />)

      expect(html, status).toContain('role="status"')
      expect(html, status).not.toContain('role="alert"')
    }
  })

  it('makes its title a heading only where it is asked to', () => {
    expect(renderToStaticMarkup(<Alert headingLevel={1} title="Gone" />)).toMatch(/<h1[^>]*>Gone/)
    expect(renderToStaticMarkup(<Alert title="Gone" />)).not.toMatch(/<h\d/)
  })

  // The guard in tests/guards/text-contrast reads one source line, and the recipe names the fill
  // and the text it carries on two. The `icon:` prefix is stripped because `pairs` passes over a
  // glyph's own colour, and here the glyph's colour is the recipe's.
  it.each([
    ['success', ['strong', 'brand']],
    ['notice', ['strong']],
    ['failure', ['strong', 'error']],
  ] as const)('clears 4.5:1 for every colour %s draws on its tint', (status, expected) => {
    const found = textOnFills(
      renderToStaticMarkup(<Alert description="x" status={status} />).replaceAll('icon:', ''),
    )

    expect(found.map(({ text }) => text)).toEqual([...expected])
    for (const { text, fill, ratio } of found) {
      expect(ratio, `${text} on ${fill}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})
