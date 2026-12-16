import { describe, it, expect } from 'vitest'
import { documentHref, matchDocumentRoute, matchPageRoute, refId, refPath } from './document-routes'

describe('refId', () => {
  it('returns a bare numeric id as a string', () => {
    expect(refId(42)).toBe('42')
  })

  it('returns a bare string id unchanged', () => {
    expect(refId('abc')).toBe('abc')
  })

  it('reads id from a populated object', () => {
    expect(refId({ id: 7, path: 'about' })).toBe('7')
  })

  it('returns null for null/undefined or an object without an id', () => {
    expect(refId(null)).toBeNull()
    expect(refId(undefined)).toBeNull()
    expect(refId({ path: 'about' })).toBeNull()
  })
})

describe('refPath', () => {
  it('reads a nested path from a populated object', () => {
    expect(refPath({ id: 1, path: 'subtle-system/kundalini' })).toBe('subtle-system/kundalini')
  })

  // SahajCloud's `buildPagePath` answers `''` for the home page, which is
  // served at the site root, and `null` for a page with no slug yet or an
  // ancestor chain it cannot resolve. Neither is an address to link to.
  it('returns null for bare ids, the home page, a missing path, and null', () => {
    expect(refPath(5)).toBeNull()
    expect(refPath({ id: 1, path: '' })).toBeNull()
    expect(refPath({ id: 1, path: null })).toBeNull()
    expect(refPath({ id: 1 })).toBeNull()
    expect(refPath(null)).toBeNull()
  })
})

describe('documentHref', () => {
  it('builds a page path at its own depth, not at its slug', () => {
    expect(documentHref('pages', { id: 1, path: 'about' })).toBe('/about')
    expect(documentHref('pages', { id: 2, path: 'subtle-system/kundalini' })).toBe(
      '/subtle-system/kundalini',
    )
  })

  it('returns null for a page reference with no path (unpublished / bare id)', () => {
    // A published page populates into an object carrying its path. An
    // unpublished one returns as a bare id and must not render a dead /undefined link.
    expect(documentHref('pages', 99)).toBeNull()
    expect(documentHref('pages', { id: 99 })).toBeNull()
  })

  it('builds a meditation path from an id (bare or populated)', () => {
    expect(documentHref('meditations', 12)).toBe('/meditations/12')
    expect(documentHref('meditations', { id: 12, path: null })).toBe('/meditations/12')
  })

  it('builds a lecture path from an id (bare or populated)', () => {
    expect(documentHref('lectures', 7)).toBe('/lectures/7')
    expect(documentHref('lectures', { id: 7, path: null })).toBe('/lectures/7')
  })

  it('returns null for collections without a public web route', () => {
    expect(documentHref('albums', { id: 1 })).toBeNull()
    expect(documentHref('app-cards', { id: 1 })).toBeNull()
    expect(documentHref('forms', { id: 1 })).toBeNull()
  })

  it('returns null for an unknown collection slug', () => {
    expect(documentHref('something-else', { id: 1, path: 'x' })).toBeNull()
  })
})

describe('matchDocumentRoute', () => {
  describe('full route', () => {
    it('matches /collection/:id and extracts the id', () => {
      expect(matchDocumentRoute('meditations', '/meditations/123')).toEqual({
        routeParams: { id: '123' },
      })
      expect(matchDocumentRoute('lectures', '/lectures/45')).toEqual({
        routeParams: { id: '45' },
      })
    })

    // ⚠ The id used to be any single segment, so a page nested under a section
    // slugged `meditations` claimed this route and 404'd inside it. Narrowing
    // the page matcher alone would not have reached this.
    it.each([
      '/meditations/first-experience',
      '/meditations/123abc',
      '/meditations/12.5',
      '/meditations/-1',
    ])('leaves the non-numeric %s to the page route', (pathname) => {
      expect(matchDocumentRoute('meditations', pathname)).toBe(false)
    })

    it('leaves a non-numeric embed path to the page route too', () => {
      expect(
        matchDocumentRoute('lectures', '/lectures/first-experience/embed', { embed: true }),
      ).toBe(false)
    })

    // `+onBeforeRoute` strips a real locale before any route runs, so a
    // prefix that reaches the matcher is not one. Matching it would serve the
    // same page at a second address.
    it.each([
      ['an unknown code', '/zz/meditations/123'],
      ['a locale-shaped code', '/es/meditations/123'],
      ['a compound code', '/pt-BR/meditations/123'],
    ])('does not match a path under %s', (_label, pathname) => {
      expect(matchDocumentRoute('meditations', pathname)).toBe(false)
    })

    it('tolerates a trailing slash', () => {
      expect(matchDocumentRoute('meditations', '/meditations/123/')).toEqual({
        routeParams: { id: '123' },
      })
    })

    it('does NOT match the embed route (id is a single segment)', () => {
      expect(matchDocumentRoute('meditations', '/meditations/123/embed')).toBe(false)
    })

    it('rejects extra segments and a missing id', () => {
      expect(matchDocumentRoute('meditations', '/meditations/123/extra')).toBe(false)
      expect(matchDocumentRoute('meditations', '/meditations')).toBe(false)
      expect(matchDocumentRoute('meditations', '/meditations/')).toBe(false)
    })

    it('does not match a different collection', () => {
      expect(matchDocumentRoute('meditations', '/lectures/123')).toBe(false)
    })
  })

  describe('embed route', () => {
    it('matches /collection/:id/embed and extracts the id', () => {
      expect(matchDocumentRoute('meditations', '/meditations/123/embed', { embed: true })).toEqual({
        routeParams: { id: '123' },
      })
    })

    it('does not match an embed path under a prefix', () => {
      expect(matchDocumentRoute('lectures', '/zz/lectures/456/embed', { embed: true })).toBe(false)
      expect(matchDocumentRoute('lectures', '/de/lectures/456/embed', { embed: true })).toBe(false)
    })

    it('does NOT match the full route (requires the /embed suffix)', () => {
      expect(matchDocumentRoute('meditations', '/meditations/123', { embed: true })).toBe(false)
    })
  })
})

describe('matchPageRoute', () => {
  /** The page the matcher names, or `false`. */
  const slugOf = (pathname: string) => {
    const match = matchPageRoute(pathname)

    return match === false ? false : match.routeParams.slug
  }

  it.each([
    ['/about', 'about'],
    ['/subtle-system/kundalini', 'kundalini'],
    ['/subtle-system/chakras/mooladhara', 'mooladhara'],
    ['/about/', 'about'],
    ['/subtle-system/kundalini/', 'kundalini'],
  ])('names the terminal segment of %s as the page', (pathname, slug) => {
    expect(slugOf(pathname)).toBe(slug)
  })

  // SahajCloud keeps a slug's native letters, and Vike hands `urlPathname`
  // over decoded (`decodePathname`, segment by segment), so the matcher sees
  // `/über-uns` and never an escape to undo.
  it.each([
    ['/über-uns', 'über-uns'],
    ['/де/софия', 'софия'],
  ])('matches the native-letter path %s', (pathname, slug) => {
    expect(slugOf(pathname)).toBe(slug)
  })

  // The guard this replaced returned false for any two-letter first segment,
  // which orphaned every child of a parent slugged `qi`. `+onBeforeRoute`
  // strips a real locale before the router runs, so nothing here judges one.
  it('serves a child of a two-letter parent', () => {
    expect(slugOf('/qi/flow')).toBe('flow')
  })

  it('does not match the routing spelling of the root', () => {
    expect(matchPageRoute('/')).toBe(false)
    expect(matchPageRoute('')).toBe(false)
  })

  it('names the home page by its routing spelling', () => {
    // `+onBeforeRoute` rewrites `/` to `/index`, which `+data.ts` reads as the
    // config's `homePage` rather than as a page slugged `index`.
    expect(slugOf('/index')).toBe('index')
  })

  // SahajCloud composes a path from at most five ancestors plus the page's own
  // slug, so a seventh segment names no page it could serve. Refusing it here
  // is what lets the URL reach the error page instead of a SahajCloud read.
  it('matches up to six segments and refuses a seventh', () => {
    expect(slugOf('/a/b/c/d/e/f')).toBe('f')
    expect(matchPageRoute('/a/b/c/d/e/f/g')).toBe(false)
  })

  it('refuses a path over the length ceiling', () => {
    expect(matchPageRoute(`/${'a'.repeat(520)}`)).toBe(false)
  })

  // ⚠ The regression guard for #62's trap, now that the page matcher is
  // greedy: `/map` and `/meditations/105` are matched by their own route
  // functions AND by this one. Without a negative precedence, Vike resolves
  // the pair in an order no file here states, and the loser renders the
  // winner's "page not found" with a 200. Nothing errors.
  it.each(['/map', '/map/nl/amsterdam', '/meditations/105', '/lectures/45/embed'])(
    'claims %s but declares itself the loser',
    (pathname) => {
      const match = matchPageRoute(pathname)

      expect(match).not.toBe(false)
      expect(match && match.precedence).toBeLessThan(0)
    },
  )
})
