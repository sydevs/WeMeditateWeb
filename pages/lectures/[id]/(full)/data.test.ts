/**
 * What the full lecture route reads to name its canonical, and when it does not.
 *
 * No `+` prefix on the filename: Vike loads every `+`-prefixed file under `pages/` as a config
 * file. See docs/rules/testing.md.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PageContextServer } from 'vike/types'

const getLectureTitleLocales = vi.fn()
const preview = { active: false, scope: null, token: null }

vi.mock('@/server/sahajcloud', () => ({
  getLectureTitleLocales: (...args: unknown[]) => getLectureTitleLocales(...args),
}))
vi.mock('@/pages/lectures/[id]/_lecture', () => ({
  loadLecture: async (pageContext: PageContextServer) => ({
    lecture: { id: 5, type: 'full', title: 'Talk', metadata: { hlsUrl: 'https://v.test/a.m3u8' } },
    locale: pageContext.locale,
    id: '5',
  }),
}))
vi.mock('@/server/site-context', () => ({
  loadSiteContext: async () => ({ settings: {}, t: () => '' }),
}))
vi.mock('@/server/live-preview', () => ({ loadLivePreview: async () => preview }))

const { data } = await import('./+data')

/** A request for lecture `id` in `locale`. */
function request(locale: string, id = '5'): PageContextServer {
  return {
    locale,
    routeParams: { id },
    urlPathname: '/lectures/5',
    urlParsed: { origin: 'https://wemeditate.com' },
  } as unknown as PageContextServer
}

beforeEach(() => {
  getLectureTitleLocales.mockReset().mockResolvedValue(['en'])
  preview.active = false
})

describe('the full lecture route', () => {
  it('serves a German request with the English canonical until the title is translated', async () => {
    const { seo } = await data(request('de'))

    expect(seo.canonical).toBe('https://wemeditate.com/lectures/5')
    expect(getLectureTitleLocales).toHaveBeenCalledWith({ id: '5' })
  })

  it('is its own canonical once the title is written in German', async () => {
    getLectureTitleLocales.mockResolvedValue(['en', 'de'])

    expect((await data(request('de'))).seo.canonical).toBe('https://wemeditate.com/de/lectures/5')
  })

  it('claims nothing where the read failed, which is not the same as "written nowhere"', async () => {
    getLectureTitleLocales.mockResolvedValue(null)

    expect((await data(request('de'))).seo.canonical).toBe('https://wemeditate.com/de/lectures/5')
  })

  it('reads nothing for English, which names itself', async () => {
    expect((await data(request('en'))).seo.canonical).toBe('https://wemeditate.com/lectures/5')
    expect(getLectureTitleLocales).not.toHaveBeenCalled()
  })

  it('reads nothing inside a live-preview session', async () => {
    preview.active = true

    expect((await data(request('de'))).seo.canonical).toBe('https://wemeditate.com/de/lectures/5')
    expect(getLectureTitleLocales).not.toHaveBeenCalled()
  })

  it('reads nothing for an id the loader will refuse', async () => {
    await data(request('de', 'abc'))

    expect(getLectureTitleLocales).not.toHaveBeenCalled()
  })
})
