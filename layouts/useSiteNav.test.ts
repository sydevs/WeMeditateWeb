// @vitest-environment jsdom
/**
 * The menu lists across re-renders. Vike keeps the layout mounted through a
 * client-side navigation and hands it fresh `settings`, so a locale switch
 * reaches this hook as new lists, not as a new mount.
 */

import { describe, it, expect, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import type { WebConfig } from '@/types/sahajcloud'
import { useSiteNav } from './useSiteNav'

// A request's page context, for whatever in the hook reads one.
vi.mock('vike-react/usePageContext', () => ({
  usePageContext: () => ({ locale: 'en', urlPathname: '/page-1' }),
}))

/** `path` is the address a link is built from; `slug` only marks the current one. */
const page = (id: number, title: string) => ({ id, slug: `page-${id}`, path: `page-${id}`, title })

/** A config whose pages carry `titles`, under ids that stay put across locales. */
const settings = (titles: string[]) =>
  ({
    featuredPages: titles.map((title, index) => page(index + 1, title)),
    classPages: [page(50, 'Classes'), page(51, 'Online classes')],
    knowledgePages: [{ ...page(100, titles[0]), path: 'about-meditation/page-100' }],
    infoPages: [page(200, 'Privacy')],
    availableLocales: ['en', 'fr'],
  }) as unknown as WebConfig

describe('useSiteNav', () => {
  it('follows a locale switch instead of keeping the first language’s titles', () => {
    const { result, rerender } = renderHook(({ config }) => useSiteNav(config), {
      initialProps: { config: settings(['History', 'Breathing']) },
    })

    expect(result.current.featured.map((link) => link.label)).toEqual(['History', 'Breathing'])

    rerender({ config: settings(['Histoire', 'Respiration']) })

    expect(result.current.featured.map((link) => link.label)).toEqual(['Histoire', 'Respiration'])
  })

  it('builds each group from its own list, and the action from the first class page', () => {
    const { result } = renderHook(() => useSiteNav(settings(['History'])))

    expect(result.current.featured).toEqual([{ label: 'History', href: '/page-1', current: false }])
    expect(result.current.knowledge.map((link) => link.href)).toEqual([
      '/about-meditation/page-100',
    ])
    expect(result.current.info.map((link) => link.label)).toEqual(['Privacy'])
    expect(result.current.action).toEqual({ label: 'Classes', href: '/page-50', current: false })
  })

  it('marks only the page being read as current', () => {
    const { result } = renderHook(() => useSiteNav(settings(['History', 'Breathing']), 'page-2'))

    expect(result.current.featured.map((link) => link.current)).toEqual([false, true])
  })

  it('links each offered language to the current path, unprefixed', () => {
    const { result } = renderHook(() => useSiteNav(settings(['History'])))

    expect(result.current.languages).toEqual([
      { code: 'en', label: 'English', href: '/page-1' },
      { code: 'fr', label: 'Français', href: '/page-1' },
    ])
  })

  it('lists every offered language, whether or not the page is published in it', () => {
    // The hook knows the site's offered locales and nothing of one page's publish state. An entry
    // for a locale the page lacks reaches the English page through the 302 in
    // `pages/[slug]/+data.ts`, whose spec holds that half.
    const { result } = renderHook(() =>
      useSiteNav({
        ...settings(['History']),
        availableLocales: ['en', 'fr', 'it'],
      } as unknown as WebConfig),
    )

    expect(result.current.languages.map((language) => language.code)).toEqual(['en', 'fr', 'it'])
    expect(new Set(result.current.languages.map((language) => language.href))).toEqual(
      new Set(['/page-1']),
    )
  })

  it('leaves out a page with no address, and survives a config with no lists', () => {
    // SahajCloud answers `path: null` for a page with no slug yet, and for one
    // whose ancestor chain it could not resolve.
    const { result } = renderHook(() =>
      useSiteNav({
        featuredPages: [
          { id: 1, title: 'Draft' },
          { id: 2, title: 'Orphan', path: null },
        ],
      } as unknown as WebConfig),
    )

    expect(result.current).toEqual({
      featured: [],
      knowledge: [],
      info: [],
      action: null,
      languages: [],
    })
  })
})
