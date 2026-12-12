/**
 * These cases are mirrored from SahajCloud's own `tests/unit/atlas-seo-route.spec.ts`.
 *
 * That is the point of the file. `parseAtlasRoute` here is a port, and a
 * port that drifts is worse than no port: the page's canonical would
 * describe a different document than its body. Keeping the two tables
 * identical means a divergence shows up as a failing test, instead of a
 * wrong canonical in production. When the upstream rule changes, change
 * both tables together.
 */

import { describe, it, expect } from 'vitest'
import {
  canonicalAtlasRoute,
  parseAtlasRoute,
  matchMapRoute,
  MAX_ATLAS_ROUTE_LENGTH,
  ATLAS_RESERVED_SEGMENTS,
} from './route'
import contract from './atlas-url-contract.json'

/**
 * `atlas-url-contract.json` is SahajCloud's file, copied byte for byte (its
 * contract sync re-copies it). The words no region may take are SahajCloud's
 * to decide, so this set must equal the contract's: a word only we drop
 * opens the wrong document, and a word only SahajCloud reserves 404s here.
 */
describe('ATLAS_RESERVED_SEGMENTS', () => {
  const theirs = new Set(contract.reservedSegments.map((word) => word.toLowerCase()))

  it('reserves every word the contract reserves', () => {
    expect([...theirs].filter((word) => !ATLAS_RESERVED_SEGMENTS.has(word))).toEqual([])
  })

  it('reserves no word the contract does not', () => {
    expect([...ATLAS_RESERVED_SEGMENTS].filter((word) => !theirs.has(word))).toEqual([])
  })

  it('reads a contract that lists each word once', () => {
    expect(theirs.size).toBe(contract.reservedSegments.length)
  })
})

describe('parseAtlasRoute', () => {
  describe('region routes', () => {
    it.each([
      ['/gb', 'gb'],
      ['/gb/london', 'london'],
      ['/belgium/flanders/antwerp/downtown-hall', 'downtown-hall'],
      // Extra and trailing slashes are the caller's formatting, not structure.
      ['/gb/london/', 'london'],
      ['//gb//london', 'london'],
      ['gb/london', 'london'],
    ])('resolves %s to the region slug %s', (route, slug) => {
      expect(parseAtlasRoute(route)).toEqual({ kind: 'region', slug })
    })

    it('keys on the terminal slug alone, whatever ancestry precedes it', () => {
      expect(parseAtlasRoute('/wrong/legacy/chain/london')).toEqual({
        kind: 'region',
        slug: 'london',
      })
    })

    it('decodes percent-encoded segments, because an address bar stores them encoded', () => {
      expect(parseAtlasRoute('/be/li%C3%A8ge')).toEqual({ kind: 'region', slug: 'liège' })
    })

    it('leaves a malformed escape alone rather than throwing', () => {
      expect(parseAtlasRoute('/gb/100%')).toEqual({ kind: 'region', slug: '100%' })
    })
  })

  describe('event routes', () => {
    it('reads an all-digits terminal segment as an event id', () => {
      expect(parseAtlasRoute('/gb/london/1204')).toEqual({ kind: 'event', id: 1204 })
    })

    it('resolves an event by id alone — the region prefix is ancestry only', () => {
      expect(parseAtlasRoute('/507')).toEqual({ kind: 'event', id: 507 })
      expect(parseAtlasRoute('/some/wrong/chain/507')).toEqual({ kind: 'event', id: 507 })
    })

    it('refuses an id that no `int4` column could hold', () => {
      expect(parseAtlasRoute('/99999999999')).toBeNull()
      expect(parseAtlasRoute('/0')).toBeNull()
    })
  })

  describe('view and legacy segments', () => {
    it.each([
      ['/gb/london/1204/register', { kind: 'event', id: 1204 }],
      ['/gb/london/1204/share', { kind: 'event', id: 1204 }],
      ['/gb/london/online', { kind: 'region', slug: 'london' }],
      ['/gb/london/calendar', { kind: 'region', slug: 'london' }],
      // The add-a-class and suggest-a-correction panels (sydevs/SahajAtlasWeb#147).
      ['/gb/london/add', { kind: 'region', slug: 'london' }],
      ['/gb/london/1204/correct', { kind: 'event', id: 1204 }],
      ['/gb/london/CORRECT', { kind: 'region', slug: 'london' }],
      // Case-insensitive, matching the widget's own lowercased comparison.
      ['/gb/london/REGISTER', { kind: 'region', slug: 'london' }],
    ])('drops the view segment in %s', (route, expected) => {
      expect(parseAtlasRoute(route)).toEqual(expected)
    })

    it.each([
      ['/events/507', { kind: 'event', id: 507 }],
      ['/regions/gb/london', { kind: 'region', slug: 'london' }],
      ['/areas/gb', { kind: 'region', slug: 'gb' }],
      ['/venues/gb/london', { kind: 'region', slug: 'london' }],
    ])('drops the legacy Atlas prefix in %s', (route, expected) => {
      expect(parseAtlasRoute(route)).toEqual(expected)
    })
  })

  describe('routes that resolve to the atlas root', () => {
    it.each([
      ['the atlas root', '/'],
      ['an empty string', ''],
      ['a bare search view', '/search'],
      ['a bare calendar view', '/calendar'],
      ['the calendar week view', '/calendar/week'],
      ['a bare filters view', '/filters'],
      ['a bare online view', '/online'],
      ['a bare share view', '/share'],
      ['a bare add view', '/add'],
      ['a bare correct view', '/correct'],
      ['the world list', '/world'],
      // The `/map/world` 301 in `+onBeforeRoute` is exact and case-sensitive,
      // so these two spellings still arrive here. The reserved word is what
      // folds them, and without it each would ask upstream for a region.
      ['the world list capitalised', '/World'],
      ['a view of the world list', '/world/search'],
      ['several stacked view segments', '/search/filters'],
      ['nothing but legacy prefixes', '/events/areas'],
    ])('resolves %s to the root', (_label, route) => {
      // A view of the root is still the root, and these are the routes this
      // site actually mounts — the landing page needs metadata of its own.
      expect(parseAtlasRoute(route)).toEqual({ kind: 'root' })
    })
  })

  // "Names nothing" and "is not a route" must not collapse into one answer:
  // the first is the root, the second is still undescribable.
  describe('strings that are not routes at all', () => {
    it.each([
      ['a query string spliced in', '/gb/london?utm_source=x'],
      ['a fragment', '/gb/london#!/x'],
      ['whitespace', '/gb/lon don'],
    ])('refuses %s rather than guessing which half was meant', (_label, route) => {
      expect(parseAtlasRoute(route)).toBeNull()
    })

    it('refuses a query or fragment on an otherwise empty route', () => {
      // Without this, `/?utm_source=x` would reduce to zero segments and be
      // answered as the landing page — a malformed URL given a real page.
      expect(parseAtlasRoute('/?utm_source=x')).toBeNull()
      expect(parseAtlasRoute('/#x')).toBeNull()
    })
  })

  describe('bounds', () => {
    it('refuses a route past the length ceiling', () => {
      const long = `/${'a'.repeat(MAX_ATLAS_ROUTE_LENGTH)}`

      expect(long.length).toBeGreaterThan(MAX_ATLAS_ROUTE_LENGTH)
      expect(parseAtlasRoute(long)).toBeNull()
    })

    it('refuses a route with more segments than any real one has', () => {
      expect(
        parseAtlasRoute(`/${Array.from({ length: 12 }, (_, i) => `s${i}`).join('/')}`),
      ).toEqual({ kind: 'region', slug: 's11' })
      expect(
        parseAtlasRoute(`/${Array.from({ length: 13 }, (_, i) => `s${i}`).join('/')}`),
      ).toBeNull()
    })

    it('counts segments before reserved words are dropped', () => {
      // One over the cap, all of it reserved: the route stays unreadable
      // instead of reducing to the landing page.
      expect(parseAtlasRoute(`/${Array(13).fill('search').join('/')}`)).toBeNull()
    })
  })
})

describe('matchMapRoute', () => {
  it.each([
    ['/map', '/'],
    ['/map/', '/'],
    ['/map/nl/amsterdam', '/nl/amsterdam'],
    ['/map/nl/amsterdam/', '/nl/amsterdam'],
    ['/map/nl/amsterdam/1204', '/nl/amsterdam/1204'],
    ['/map/search', '/search'],
    ['/map/nl/amsterdam/add', '/nl/amsterdam/add'],
    ['/map/nl/amsterdam/1204/correct', '/nl/amsterdam/1204/correct'],
  ])('matches %s to the atlas route %s', (pathname, atlasRoute) => {
    expect(matchMapRoute(pathname)).toEqual({ routeParams: { atlasRoute } })
  })

  it.each([
    ['the homepage', '/'],
    ['another page', '/about'],
    // ⚠ The trap the ticket flags: a page whose slug merely starts with "map"
    // is a Pages document, not the atlas.
    ['a page whose slug starts with map', '/maps'],
    ['a nested non-atlas route', '/meditations/142'],
    // `+onBeforeRoute` strips a real locale first, so a prefix that reaches
    // the matcher is not one, and the atlas must not answer under it.
    ['the atlas under an unknown code', '/zz/map'],
    ['an atlas route under an unknown code', '/zz/map/nl/amsterdam'],
    ['the atlas under a locale-shaped code', '/fr/map'],
  ])('does not match %s', (_label, pathname) => {
    expect(matchMapRoute(pathname)).toBe(false)
  })
})

describe('native-letter region slugs', () => {
  it.each([
    [
      'Cyrillic, encoded as Vike or a crawler may send it',
      '/bg/%D1%81%D0%BE%D1%84%D0%B8%D1%8F',
      '/bg/софия',
    ],
    ['Cyrillic, raw', '/bg/софия', '/bg/софия'],
    [
      'Latin diacritic, encoded',
      '/de/trier/universit%C3%A4t-trier/1998',
      '/de/trier/universität-trier/1998',
    ],
    [
      'Latin diacritic, raw',
      '/de/trier/universität-trier/1998',
      '/de/trier/universität-trier/1998',
    ],
    ['a decomposed umlaut composes', '/de/universita\u0308t-trier', '/de/universität-trier'],
    ['a malformed escape stays as written', '/de/100%', '/de/100%'],
    ['an encoded slash stays encoded', '/de/a%2Fb', '/de/a%2Fb'],
    ['the root', '/', '/'],
  ])('canonicalAtlasRoute: %s', (_label, route, expected) => {
    expect(canonicalAtlasRoute(route)).toBe(expected)
    expect(canonicalAtlasRoute(expected)).toBe(expected)
  })

  it.each([
    ['/map/bg/%D1%81%D0%BE%D1%84%D0%B8%D1%8F', '/bg/софия'],
    ['/map/bg/софия', '/bg/софия'],
    ['/map/de/trier/universit%C3%A4t-trier/1998', '/de/trier/universität-trier/1998'],
    ['/map/de/trier/universität-trier/1998', '/de/trier/universität-trier/1998'],
  ])('matchMapRoute hands %s over as the one decoded route %s', (pathname, atlasRoute) => {
    expect(matchMapRoute(pathname)).toEqual({ routeParams: { atlasRoute } })
  })

  it('names the region by its decoded terminal segment', () => {
    expect(parseAtlasRoute('/bg/%D1%81%D0%BE%D1%84%D0%B8%D1%8F')).toEqual({
      kind: 'region',
      slug: 'софия',
    })
    expect(parseAtlasRoute('/bg/софия')).toEqual({ kind: 'region', slug: 'софия' })
  })
})
