/**
 * Regression test: an incomplete WebConfig (for example, missing
 * featuredPages) must not crash the layout. It previously threw through
 * assertSettingsConfigured() outside the error boundary, which surfaced as
 * a 500 on every rendered page, including the homepage.
 *
 * The menu and the footer render for real, so the test also covers what the
 * bare chrome promises: one main menu, the footer's links, and each offered
 * language linked to the current page.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { EN_TRANSLATIONS } from '@/lib/i18n/i18n'
import LayoutChrome from './LayoutChrome'

const ctx: { settings: unknown; page: unknown; urlPathname: string } = {
  settings: undefined,
  page: undefined,
  urlPathname: '/index',
}

vi.mock('vike-react/useData', () => ({
  useData: () => ({ settings: ctx.settings, page: ctx.page }),
}))
vi.mock('vike-react/usePageContext', () => ({
  usePageContext: () => ({
    locale: 'en',
    urlPathname: ctx.urlPathname,
    translations: EN_TRANSLATIONS,
  }),
}))

const fullSettings = {
  availableLocales: ['en', 'fr'],
  featuredPages: [
    { title: 'Meditate', slug: 'meditate', path: 'meditate' },
    { title: 'Music', slug: 'music', path: 'music' },
  ],
  // Nested, as the knowledge pages are: the menu links them at their own
  // address rather than at a flat slug that 302s there.
  knowledgePages: [{ title: 'History', slug: 'history', path: 'about-meditation/history' }],
  classPages: [{ title: 'Classes near me', slug: 'classes', path: 'classes' }],
  infoPages: [{ title: 'Privacy', slug: 'privacy', path: 'privacy' }],
}

const render = () => renderToStaticMarkup(<LayoutChrome>page content</LayoutChrome>)

/** The slice of `html` from its first `open` to the matching `close`. */
function between(html: string, open: string, close: string): string {
  const start = html.indexOf(open)

  return html.slice(start, html.indexOf(close, start))
}

describe('LayoutChrome', () => {
  beforeEach(() => {
    ctx.page = undefined
    ctx.urlPathname = '/index'
  })

  it('renders only children when settings are absent (error-page / SahajCloud-down path)', () => {
    ctx.settings = undefined
    const html = render()

    expect(html).toContain('page content')
    // No chrome when settings are unavailable.
    expect(html).not.toContain('<nav')
    expect(html).not.toContain('<footer')
  })

  it('does not throw when featuredPages/homePage are missing', () => {
    // The old assertSettingsConfigured() threw here → unhandled SSR error → 500.
    ctx.settings = { classPages: [], knowledgePages: [], infoPages: [] }
    expect(() => render()).not.toThrow()
  })

  it('puts the skip link, the menu, <main> and the footer in that order', () => {
    ctx.settings = fullSettings
    const html = render()
    const order = ['<header', '<main', 'page content', '</main>', '<footer'].map((part) =>
      html.indexOf(part),
    )

    expect(order.every((at) => at > -1)).toBe(true)
    expect(order).toEqual([...order].sort((a, b) => a - b))
    // The skip link is the first thing a keyboard reaches.
    expect(html.indexOf('href="#main-content"')).toBeLessThan(order[0])
    expect(html).toContain('<main id="main-content" tabindex="-1">')
  })

  it('lists the featured pages, the knowledge pages and the class link in one main menu', () => {
    ctx.settings = fullSettings
    const header = between(render(), '<header', '</header>')

    expect(header.match(/<nav/g)).toHaveLength(1)
    expect(header).toContain('aria-label="Main menu"')
    for (const href of ['/', '/meditate', '/music', '/about-meditation/history', '/classes']) {
      expect(header).toContain(`href="${href}"`)
    }
    // The knowledge pages sit under their group's label, in a list of their own.
    expect(header).toMatch(/<li>About Meditation<ul><li><a [^>]*href="\/about-meditation\/history"/)
  })

  it('leaves the knowledge group out when there are no knowledge pages', () => {
    ctx.settings = { ...fullSettings, knowledgePages: [] }

    expect(render()).not.toContain('About Meditation')
  })

  it('marks the page being read, and only that one', () => {
    ctx.settings = fullSettings
    ctx.page = { slug: 'music' }
    const html = render()

    expect(html.match(/aria-current="page"/g)).toHaveLength(1)
    expect(html).toMatch(/<a [^>]*aria-current="page"[^>]*>Music<\/a>/)
  })

  it('lists the info pages in the footer, under a heading that names the list', () => {
    ctx.settings = fullSettings
    const footer = between(render(), '<footer', '</footer>')

    expect(footer).toContain('href="/privacy"')
    expect(footer).toContain(`<p>© WeMeditate, ${new Date().getFullYear()}</p>`)

    for (const [, labelledBy] of footer.matchAll(/<nav aria-labelledby="([^"]+)"/g)) {
      expect(footer).toContain(`<h2 id="${labelledBy}"`)
    }
    expect(footer.match(/<nav/g)).toHaveLength(2)
  })

  it('links each offered language to the current page in that language', () => {
    // `/index` is routing-internal and handed on as written: `Link` is what
    // resolves it, to `/` for English and `/fr` for French.
    ctx.settings = fullSettings
    const home = between(render(), '<footer', '</footer>')

    expect(home).toMatch(/<a [^>]*href="\/"[^>]*hrefLang="en"[^>]*>English<\/a>/i)
    expect(home).toMatch(/<a [^>]*href="\/fr"[^>]*hrefLang="fr"[^>]*>Français<\/a>/i)

    ctx.urlPathname = '/music'
    const page = between(render(), '<footer', '</footer>')

    expect(page).toMatch(/<a [^>]*href="\/music"[^>]*>English<\/a>/)
    expect(page).toMatch(/<a [^>]*href="\/fr\/music"[^>]*>Français<\/a>/)
  })

  it('draws no design: nothing in the chrome but the skip link carries a class', () => {
    ctx.settings = fullSettings
    const html = render()
    const classed = [...html.matchAll(/<(\w+)[^>]*\sclass="([^"]*)"/g)]
      // `Link` puts its focus ring on every link, which is behaviour for a
      // keyboard and not a look.
      .filter(([, , classes]) => classes.trim() !== 'focus-ring')
      .map(([, tag, classes]) => `${tag}${classes.includes('sr-only') ? ':skip' : ''}`)

    expect(classed).toEqual(['a:skip'])
  })
})
