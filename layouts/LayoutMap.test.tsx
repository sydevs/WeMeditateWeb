/**
 * `/{locale}/map` answers in every locale SahajCloud defines, and every other
 * route 404s a locale the site does not offer. So this layout is the one place
 * a header renders under a locale its own links cannot use, and `Link` falls
 * back to the default locale there.
 *
 * The real `Header` renders here rather than a stand-in: what is under test is
 * the href a visitor would click, which only the whole chain spells.
 */
import { describe, it, expect, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { EN_TRANSLATIONS } from '@/lib/i18n/i18n'
import { anchorFor } from '@/tests/_helpers/markup'

const ctx: { locale: string } = { locale: 'en' }

const settings = {
  availableLocales: ['en', 'fr'],
  featuredPages: [{ title: 'About', slug: 'about', path: 'about' }],
  knowledgePages: [],
  featuredArticles: [],
  classPages: [],
}

vi.mock('vike-react/useData', () => ({ useData: () => ({ settings }) }))
vi.mock('vike-react/usePageContext', () => ({
  usePageContext: () => ({
    locale: ctx.locale,
    urlPathname: '/map',
    translations: EN_TRANSLATIONS,
    data: { settings },
  }),
}))

const { default: LayoutMap } = await import('./LayoutMap')

function chrome(locale: string): string {
  ctx.locale = locale

  return renderToStaticMarkup(<LayoutMap>map</LayoutMap>)
}

describe('LayoutMap chrome on a locale the site does not offer', () => {
  it('links the logo and the nav items in English', () => {
    const html = chrome('kn')

    expect(anchorFor(html, '/about')).toContain('<a')
    expect(html).not.toContain('href="/kn/about"')
    expect(html).not.toContain('href="/kn"')
  })

  it('keeps the request locale on a locale the site does offer', () => {
    const html = chrome('fr')

    expect(anchorFor(html, '/fr/about')).toContain('<a')
    expect(html).not.toContain('href="/about"')
  })
})
