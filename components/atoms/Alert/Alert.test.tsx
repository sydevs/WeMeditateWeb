import { House, RotateCw } from 'lucide-react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { contrast } from '@/tests/_helpers/contrast'
import { Alert } from './Alert'

describe('<Alert>', () => {
  it('interrupts a screen reader for a failure only', () => {
    expect(renderToStaticMarkup(<Alert color="danger" description="x" />)).toContain('role="alert"')

    for (const color of ['primary', 'neutral'] as const) {
      const html = renderToStaticMarkup(<Alert color={color} description="x" />)

      expect(html, color).toContain('role="status"')
      expect(html, color).not.toContain('role="alert"')
    }
  })

  it('makes its title a heading only where it is asked to', () => {
    expect(renderToStaticMarkup(<Alert headingLevel={1} title="Gone" />)).toMatch(/<h1[^>]*>Gone/)
    expect(renderToStaticMarkup(<Alert title="Gone" />)).not.toMatch(/<h\d/)
  })

  it('draws a link for somewhere to go and a button for something to do', () => {
    const html = renderToStaticMarkup(
      <Alert
        actions={[
          { label: 'Try Again', icon: RotateCw, onClick: () => {} },
          { label: 'Back to Home', icon: House, href: '/' },
        ]}
      />,
    )

    expect(html).toMatch(/<button[^>]*>.*Try Again<\/button>/)
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>.*Back to Home<\/a>/)
  })

  // The guard in tests/guards/text-contrast reads one source line, and an action sits on a fill
  // two elements up.
  it('clears 4.5:1 for every message and action on its tint', () => {
    for (const color of ['primary', 'neutral', 'danger'] as const) {
      const html = renderToStaticMarkup(
        <Alert actions={[{ label: 'Go', icon: House, href: '/' }]} color={color} />,
      )
      const fill = html.match(/ bg-([a-z]+-[a-z0-9]+)/)?.[1]
      const texts = [...html.matchAll(/[ "]text-((?:teal|gray|error)-[a-z0-9]+)/g)].map((m) => m[1])

      expect(texts.length, color).toBe(2)
      for (const text of texts) {
        expect(contrast(text, fill as string), `${text} on ${fill}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})
