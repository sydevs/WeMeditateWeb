import { describe, it, expect, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import type { Page } from '@/types/payload/payload-types'
import { PageTemplate } from './PageTemplate'

// VideoPlayer is wrapped in vike-react's ClientOnly; render its fallback (what
// it renders server-side) so a page with a featured video still produces markup.
vi.mock('vike-react/ClientOnly', () => ({
  ClientOnly: ({ fallback }: { fallback?: ReactNode }) => fallback ?? null,
}))

/** Empty Lexical editor state: no body content. */
const emptyContent = {
  root: { type: 'root', children: [], direction: 'ltr', format: '', indent: 0, version: 1 },
}

function makePage(overrides: Partial<Page> = {}): Page {
  return {
    id: 1,
    slug: 'meditate',
    title: 'Meditate Now',
    content: emptyContent,
    author: null,
    featuredVideo: null,
    meta: null,
    ...overrides,
  } as unknown as Page
}

describe('<PageTemplate>', () => {
  it('gives every page exactly one <h1>, its title', () => {
    const html = renderToStaticMarkup(<PageTemplate page={makePage()} />)

    expect(html).toContain('<h1>Meditate Now</h1>')
    expect(html.match(/<h1/g)).toHaveLength(1)
  })

  it('keeps that one <h1> on a page that leads with a splash block', () => {
    // No block draws a title any more, so a lead splash, titled or not, never
    // stands in for the heading and never adds a second one (#278).
    const splash = (title?: string) => ({
      root: {
        type: 'root',
        children: [
          {
            type: 'block',
            fields: { blockType: 'splash', ...(title === undefined ? {} : { title }) },
          },
        ],
      },
    })

    for (const content of [splash(), splash('Discover it')]) {
      const html = renderToStaticMarkup(
        <PageTemplate page={makePage({ content } as unknown as Partial<Page>)} />,
      )

      expect(html.match(/<h1/g)).toHaveLength(1)
      expect(html).toContain('<h1>Meditate Now</h1>')
    }
  })

  it('prints the author’s name', () => {
    const page = makePage({
      author: { id: 7, name: 'Shri Mataji' },
    } as unknown as Partial<Page>)

    expect(renderToStaticMarkup(<PageTemplate page={page} />)).toContain('<p>Shri Mataji</p>')
  })

  it('carries no class of its own: the design is the redesign’s to add', () => {
    const html = renderToStaticMarkup(<PageTemplate page={makePage()} />)

    expect(html).toBe('<article><h1>Meditate Now</h1></article>')
  })
})
