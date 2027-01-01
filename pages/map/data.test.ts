/**
 * What the atlas data hook asks SahajCloud for, and what it hands the page.
 *
 * No `+` prefix on the filename: Vike loads every `+`-prefixed file under
 * `pages/` as a config file. See docs/rules/testing.md.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PageContextServer } from 'vike/types'

const getAtlasSeo = vi.fn()

vi.mock('@/server/sahajcloud', () => ({
  getAtlasSeo: (...args: unknown[]) => getAtlasSeo(...args),
}))
vi.mock('@/server/site-context', () => ({
  loadSiteContext: async () => ({ settings: {}, t: () => '' }),
}))

const { data } = await import('./+data')

function request(locale: string, origin: string | null = 'https://wemeditate.com') {
  return {
    locale,
    routeParams: { atlasRoute: '/nl/amsterdam' },
    urlParsed: { origin },
  } as unknown as PageContextServer
}

beforeEach(() => {
  getAtlasSeo.mockReset().mockResolvedValue(null)
})

describe('the atlas data hook', () => {
  it.each([
    ['en', '/map'],
    ['fr', '/fr/map'],
  ])(
    'in %s, routes the widget under %s and names that page to SahajCloud',
    async (locale, base) => {
      const result = await data(request(locale))

      expect(result.base).toBe(base)
      expect(getAtlasSeo).toHaveBeenCalledWith({
        route: '/nl/amsterdam',
        locale,
        page: `https://wemeditate.com${base}`,
      })
    },
  )

  it('names no page where the request has no origin to name it by', async () => {
    await data(request('fr', null))

    expect(getAtlasSeo.mock.calls[0][0].page).toBeUndefined()
  })
  // A class with no `languages` at all is `atlasSeoSchema`'s case, not this one: the schema fills
  // the field before `data` reads it (`lib/atlas/responses.test.ts`).
  it.each([
    [['en', 'fr', 'not a code'], 'anglais, français et not a code'],
    [[], ''],
  ])('words the class languages %j in the page’s language', async (languages, worded) => {
    getAtlasSeo.mockResolvedValue({
      type: 'event',
      content: { languages },
      alternates: [],
      openGraph: {},
      jsonLd: '{}',
    })

    expect((await data(request('fr'))).languages).toBe(worded)
  })
})
