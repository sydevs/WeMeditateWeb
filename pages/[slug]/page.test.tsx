/**
 * What a content page renders: its title as the one `<h1>`, then its body,
 * with no design and nothing after it — published and under a live preview
 * alike, and the same on the server as in the browser.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import type { LivePreviewState } from '@/lib/live-preview/protocol'
import type { Locale } from '@/types/sahajcloud'
import type { Page } from '@/types/payload/payload-types'
import { EN_TRANSLATIONS } from '@/lib/i18n/i18n'

const routeData: { current: unknown } = { current: {} }
const context: {
  current: {
    locale: Locale
    urlPathname: string
    livePreview?: LivePreviewState
    urlParsed?: { origin: string | null }
  }
} = { current: { locale: 'en', urlPathname: '/' } }

vi.mock('vike-react/useData', () => ({ useData: () => routeData.current }))
vi.mock('vike-react/usePageContext', () => ({
  usePageContext: () => ({
    urlParsed: { origin: 'https://wemeditate.com' },
    ...context.current,
    translations: EN_TRANSLATIONS,
  }),
}))
vi.mock('vike-react/useConfig', () => ({ useConfig: () => () => {} }))
vi.mock('vike-react/ClientOnly', () => ({
  ClientOnly: ({ fallback }: { fallback?: ReactNode }) => fallback ?? null,
}))

const { Page } = await import('./+Page')

const content = {
  root: {
    type: 'root',
    direction: 'ltr',
    format: '',
    indent: 0,
    version: 1,
    children: [
      {
        type: 'paragraph',
        direction: 'ltr',
        format: '',
        indent: 0,
        version: 1,
        children: [
          {
            type: 'text',
            text: 'Sit, and notice.',
            version: 1,
            detail: 0,
            format: 0,
            mode: 'normal',
            style: '',
          },
        ],
      },
    ],
  },
}

const page = (slug: string, title: string) =>
  ({
    id: slug.length + 1,
    slug,
    title,
    content,
    author: null,
    featuredVideo: null,
    meta: null,
  }) as unknown as Page

/** Upstream leaves the home page's slug blank; `/` serves it. */
const HOME = page('', 'We Meditate')
const ARTICLE = page('about-meditation', 'About Meditation')

function render(document: Page, pageContext: (typeof context)['current']) {
  routeData.current = {
    page: document,
    // The route param, as `+data.ts` returns it: `/` arrives as `index`.
    slug: pageContext.urlPathname.split('/').pop(),
  }
  context.current = pageContext

  return renderToStaticMarkup(<Page />)
}

beforeEach(() => {
  context.current = { locale: 'en', urlPathname: '/' }
})

describe('a content page', () => {
  it.each([
    ['the home page', HOME, '/index'],
    ['an article', ARTICLE, '/about-meditation'],
  ] as const)('renders %s as its title and its body, and nothing else', (_name, document, at) => {
    const html = render(document, { locale: 'en', urlPathname: at })

    expect(html).toBe(`<article><h1>${document.title}</h1><p>Sit, and notice.</p></article>`)
  })

  it('renders the same markup in the browser, whose pageContext carries no origin', () => {
    // Hydration must reproduce the server's markup or React discards it, so
    // the page may not read anything the two renders disagree about. The
    // browser's own `urlParsed` carries no origin.
    const at: (typeof context)['current'] = { locale: 'en', urlPathname: '/about-meditation' }
    const server = render(ARTICLE, at)

    context.current = { ...at, urlParsed: { origin: null } }

    expect(renderToStaticMarkup(<Page />)).toBe(server)
  })

  it('renders the stored page under an open live preview until an edit arrives', () => {
    const html = render(ARTICLE, {
      locale: 'en',
      urlPathname: '/about-meditation',
      livePreview: { active: true, scope: 'wm-web-config' },
    })

    expect(html).toContain('<h1>About Meditation</h1>')
    expect(html).toContain('Sit, and notice.')
  })
})
