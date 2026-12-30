import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { contrast } from '@/tests/_helpers/contrast'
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
  // and the text it carries on two.
  it('clears 4.5:1 for every message on its tint', () => {
    for (const status of ['success', 'notice', 'failure'] as const) {
      const html = renderToStaticMarkup(<Alert description="x" status={status} />)
      const fill = html.match(/ bg-([a-z]+-[a-z0-9]+)/)?.[1]
      const texts = [...html.matchAll(/[ "]text-((?:teal|gray|error)-[a-z0-9]+)/g)].map((m) => m[1])

      expect(texts.length, status).toBe(1)
      for (const text of texts) {
        expect(contrast(text, fill as string), `${text} on ${fill}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})
