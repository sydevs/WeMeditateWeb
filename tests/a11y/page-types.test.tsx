// @vitest-environment jsdom
/**
 * The blocking accessibility gate: axe over each page type a visitor browses, plus the two
 * embedded players. Any violation fails and nothing is a warning (sydevs/WeMeditateWeb#162). It
 * renders the real chrome, because that is where the landmark defects lived; the rules jsdom
 * cannot decide go to `docs/accessibility-walkthrough.md`.
 */

import { describe, it, expect, vi, afterAll, beforeEach, afterEach } from 'vitest'
import { writeFileSync } from 'node:fs'
import type { ReactNode } from 'react'
import type { Page } from '@/types/sahajcloud'
import { renderToStaticMarkup } from 'react-dom/server'
import axe, { type Result } from 'axe-core'
import { EN_TRANSLATIONS, enT } from '@/lib/i18n/i18n'
import { pageSeo } from '@/lib/seo/content-seo'
import { MAIN_CONTENT_ID } from '@/lib/a11y/route-announcer'
import { AXE_TAGS, axeOptions } from '@/tests/_helpers/axe'
import {
  articlePage,
  atlasSeo,
  homePage,
  lecture,
  meditation,
  musicPage,
  webConfig,
} from './fixtures'

/** Route data, swapped per target before the render. */
const routeData: { current: unknown } = { current: {} }

vi.mock('vike-react/useData', () => ({ useData: () => routeData.current }))
vi.mock('vike-react/usePageContext', () => ({
  usePageContext: () => ({
    locale: 'en',
    urlPathname: '/index',
    urlParsed: { origin: 'https://wemeditate.com' },
    translations: EN_TRANSLATIONS,
  }),
}))
vi.mock('vike-react/useConfig', () => ({ useConfig: () => () => {} }))
vi.mock('vike-react/ClientOnly', () => ({
  ClientOnly: ({ fallback }: { fallback?: ReactNode }) => fallback ?? null,
}))

const { default: LayoutChrome } = await import('@/layouts/LayoutChrome')
const { default: LayoutMap } = await import('@/layouts/LayoutMap')
const { Page: HomeOrArticlePage } = await import('@/pages/[slug]/+Page')
const { Page: MeditationPage } = await import('@/pages/meditations/[id]/(full)/+Page')
const { Page: LecturePage } = await import('@/pages/lectures/[id]/(full)/+Page')
const { Page: MapPage } = await import('@/pages/map/+Page')
const { Page: MeditationEmbedPage } = await import('@/pages/meditations/[id]/embed/+Page')
const { Page: LectureEmbedPage } = await import('@/pages/lectures/[id]/embed/+Page')

/**
 * Rules jsdom cannot decide, disabled by name so they are visibly out of scope rather than
 * silently not firing. `page-has-heading-one` and `landmark-one-main` are not among the two
 * needing a drawn box: axe cannot confirm it is looking at a top frame here, so it answers
 * `incomplete` for both **even when both are present** (axe-core@4.14.0).
 */
const UNDECIDABLE = ['color-contrast', 'target-size', 'page-has-heading-one', 'landmark-one-main']

/**
 * The two further rules an embed cannot satisfy, because it has no chrome: it
 * is a fragment of someone else's page, with no landmark to contain its content
 * and no menu to skip past. Nothing else is relaxed for them.
 */
const CHROME_ONLY = ['region', 'bypass']

/**
 * Everything a server render can put in the tab order. `[tabindex]` covers both
 * directions: a `-1` stop would be a finding here, not an omission.
 */
const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]'

/**
 * The `seo` document the route's `+data.ts` hands a content page, so a target
 * carries the same route data a request does.
 */
const seoFor = (page: Page, path: string) =>
  pageSeo({
    page,
    settings: webConfig,
    locales: [],
    route: { origin: 'https://wemeditate.com', path, locale: 'en', t: enT },
  })

/** Every target, as the gate's own output names them. */
const TARGETS = [
  {
    name: 'home',
    chrome: true,
    render: () => {
      routeData.current = {
        settings: webConfig,
        page: homePage,
        slug: 'index',
        seo: seoFor(homePage, '/'),
      }

      return (
        <LayoutChrome>
          <HomeOrArticlePage />
        </LayoutChrome>
      )
    },
  },
  {
    name: 'article',
    chrome: true,
    render: () => {
      routeData.current = {
        settings: webConfig,
        page: articlePage,
        slug: articlePage.slug,
        seo: seoFor(articlePage, `/${articlePage.slug}`),
      }

      return (
        <LayoutChrome>
          <HomeOrArticlePage />
        </LayoutChrome>
      )
    },
  },
  {
    name: 'music',
    chrome: true,
    render: () => {
      // No `seo`, as the meditation and lecture targets do: the head is built
      // outside the component tree, so nothing rendered here reads it.
      routeData.current = { settings: webConfig, page: musicPage, slug: musicPage.slug }

      return (
        <LayoutChrome>
          <HomeOrArticlePage />
        </LayoutChrome>
      )
    },
  },
  {
    name: 'meditation',
    chrome: true,
    render: () => {
      routeData.current = { settings: webConfig, meditation, musicTracks: [] }

      return (
        <LayoutChrome>
          <MeditationPage />
        </LayoutChrome>
      )
    },
  },
  {
    name: 'lecture',
    chrome: true,
    render: () => {
      routeData.current = { settings: webConfig, lecture, locale: 'en' }

      return (
        <LayoutChrome>
          <LecturePage />
        </LayoutChrome>
      )
    },
  },
  {
    name: 'map',
    chrome: true,
    render: () => {
      routeData.current = { settings: webConfig, atlas: atlasSeo }

      return (
        <LayoutMap>
          <MapPage />
        </LayoutMap>
      )
    },
  },
  {
    name: 'meditation embed',
    chrome: false,
    render: () => {
      routeData.current = { meditation, musicTracks: [] }

      return <MeditationEmbedPage />
    },
  },
  {
    name: 'lecture embed',
    chrome: false,
    render: () => {
      routeData.current = { lecture, locale: 'en' }

      return <LectureEmbedPage />
    },
  },
]

/**
 * The document shell vike serves, which no component here renders: the `lang`
 * from `pages/+onBeforeRender.ts` and a `<title>`. Without them every target
 * would report `html-has-lang` and `document-title` against markup that is
 * not theirs.
 */
function mountDocument(markup: string): void {
  document.documentElement.lang = 'en'
  document.title = 'We Meditate'
  document.body.innerHTML = markup
}

/** Findings, as `<rule-id> (<impact>): <node count>`, so a failure reads. */
function describeResults(results: Result[], label: string): string[] {
  return results.map(
    (result) =>
      `${result.id} (${label}, ${result.impact ?? 'unknown'}): ${result.nodes.length} node(s) — ` +
      result.nodes
        .slice(0, 3)
        .map((node) => node.target.join(' '))
        .join(' | '),
  )
}

async function violationsFor(target: (typeof TARGETS)[number]): Promise<string[]> {
  mountDocument(renderToStaticMarkup(target.render()))

  // The whole document, not `document.body`: axe runs its page-level rules —
  // `page-has-heading-one`, `landmark-one-main`, `region`, `bypass` — only when
  // the context is the document itself, and silently skips all four over a
  // fragment. Three of this goal's own lines are those rules.
  const result = await axe.run(
    document,
    axeOptions(target.chrome ? UNDECIDABLE : [...UNDECIDABLE, ...CHROME_ONLY]),
  )
  // `incomplete` counts too: axe decides `page-has-heading-one` and `landmark-one-main` from a
  // check answering `undefined` rather than `false`, so both land there and never in
  // `violations`. The rules that genuinely cannot be decided without layout are already off by
  // name, so anything left here is a finding a reviewer owes an answer.
  const violations = [
    ...describeResults(result.violations, 'violation'),
    ...describeResults(result.incomplete, 'needs review'),
  ]

  report.push({ target: target.name, violations })

  return violations
}

/**
 * Per-target counts for the job summary, written whether the run passed or
 * failed — `scripts/a11y-summary.mjs` is what makes the result visible on the
 * pull request without anyone asking for it.
 */
const report: { target: string; violations: string[] }[] = []

/**
 * Where the counts land. `scripts/a11y-summary.mjs` defaults to this name and
 * `.gitignore` lists it, so the three have to agree.
 */
const A11Y_REPORT_PATH = 'a11y-report.json'

describe('accessibility · page types', () => {
  afterAll(() => {
    writeFileSync(A11Y_REPORT_PATH, `${JSON.stringify({ targets: report }, null, 2)}\n`)
  })

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('runs the rule set the goal asks for, with only the undecidable rules off', () => {
    // Without this, dropping `best-practice` would silently stop the gate
    // seeing `heading-order` and `landmark-unique`, two of the goal's own lines.
    expect(AXE_TAGS).toContain('best-practice')

    // The literal lists, not `axeOptions()`'s own output: that is built from the
    // array handed to it, so comparing the two restates the input and would
    // pass with any rule added to either list.
    expect(UNDECIDABLE).toEqual([
      'color-contrast',
      'target-size',
      'page-has-heading-one',
      'landmark-one-main',
    ])
    expect(CHROME_ONLY).toEqual(['region', 'bypass'])
  })

  it('keeps the Popover atom on the path the gate walks', () => {
    // `nested-interactive` is one of this gate's own lines and the popover atom is where that
    // defect lived, so without this the rule could go on passing over a tree that no longer
    // holds the element it is aimed at.
    const meditationTarget = TARGETS.find((target) => target.name === 'meditation')

    if (!meditationTarget) throw new Error('the meditation target is gone')

    mountDocument(renderToStaticMarkup(meditationTarget.render()))

    const triggers = [...document.querySelectorAll('button[aria-expanded]')]

    expect(triggers.length).toBeGreaterThanOrEqual(1)
    for (const trigger of triggers) {
      // Collapsed on a server render, and never a control inside a control.
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(trigger.closest('a, button:not([aria-expanded])')).toBeNull()
    }
  })

  it.each(TARGETS.map((target) => [target.name, target] as const))(
    '%s renders the structural contract axe cannot decide here',
    (_name, target) => {
      mountDocument(renderToStaticMarkup(target.render()))

      const count = (selector: string) => document.querySelectorAll(selector).length

      // A page type owes exactly one outline root and one main landmark; an
      // embed owes neither, because it is a fragment of someone else's page.
      expect({ h1: count('h1'), main: count('main') }).toEqual(
        target.chrome ? { h1: 1, main: 1 } : { h1: 0, main: 0 },
      )

      // The skip link is the first stop in DOM order, ahead of the menu. An
      // embed renders none: it has no menus to skip and no `<main>` to point
      // at.
      const first = document.querySelector(FOCUSABLE)

      expect(first?.getAttribute('href') ?? null).toBe(target.chrome ? `#${MAIN_CONTENT_ID}` : null)
      expect(count(`a[href="#${MAIN_CONTENT_ID}"]`)).toBe(target.chrome ? 1 : 0)
    },
  )

  it.each(TARGETS.map((target) => [target.name, target] as const))(
    '%s has no axe violations',
    async (_name, target) => {
      expect(await violationsFor(target)).toEqual([])
    },
    30_000,
  )
})
