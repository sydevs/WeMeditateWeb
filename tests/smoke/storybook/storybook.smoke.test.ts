/**
 * Smoke specs for the Storybook component library preview.
 *
 * Storybook's static build is a client-rendered app. There is no server or
 * SahajCloud to exercise, so a generic HTML fetch tells us little. But the
 * build emits `/index.json` (every story and Docs page, with its title and
 * source file) and `/manifests/components.json` (what a coding agent reads),
 * which are strong, server-free signals that the library compiled and
 * serves. No Playwright needed.
 *
 * CI sets PREVIEW_URL to the library's preview URL (see the smoke job).
 */
import { describe, it, expect } from 'vitest'
import { fetchPage } from '@/tests/smoke/_helpers/preview'

interface StoryIndex {
  v?: number
  entries?: Record<string, { type?: string; title?: string; name?: string; importPath?: string }>
}

interface ComponentManifest {
  components?: Record<string, { id?: string; name?: string; description?: string }>
}

describe('storybook preview', () => {
  it('serves the Storybook app shell', async () => {
    const root = await fetchPage('/')

    expect(root.status, 'Storybook root should return 200').toBe(200)
    expect(root.contentType, 'Storybook root should be HTML').toContain('text/html')
    expect(root.html, 'the shell should reference Storybook').toMatch(/storybook/i)
  })

  it('exposes a non-empty story index at /index.json', async () => {
    const res = await fetchPage('/index.json')

    expect(res.status, '/index.json should return 200').toBe(200)

    const entries = Object.values((JSON.parse(res.html) as StoryIndex).entries ?? {})
    const stories = entries.filter((entry) => entry.type === 'story')

    // Every surviving component has two stories or more. This guards against an empty or
    // partial build, without being brittle about the exact count.
    expect(
      stories.length,
      `expected a healthy number of stories, got ${stories.length}`,
    ).toBeGreaterThanOrEqual(40)

    for (const story of stories) {
      expect(story.name, 'story entries should have a name').toBeTruthy()
      expect(story.importPath ?? '', `${story.title} should name its source`).toMatch(
        /\.stories\.tsx$/,
      )
    }

    // The sidebar follows the folders, and a mock-up never reaches the published one
    // (`storyEntries` in `.storybook/main.ts`).
    const sections = new Set(entries.map((entry) => entry.title?.split('/')[0]))

    expect([...sections].sort()).toEqual(['Atoms', 'Foundations', 'Molecules', 'Organisms'])
  })

  it('exposes what an agent reads at /manifests/components.json', async () => {
    const res = await fetchPage('/manifests/components.json')

    expect(res.status, '/manifests/components.json should return 200').toBe(200)

    const components = (JSON.parse(res.html) as ComponentManifest).components ?? {}

    expect(components['atoms-button']?.description, 'Button should be described').toBeTruthy()
    expect(
      Object.keys(components).filter((id) => id.startsWith('proposals-')),
      'no mock-up in what agents read',
    ).toEqual([])
  })

  /**
   * The refusal ships in the build output alone (#174), so only a deployment can confirm
   * Cloudflare applies it. `tests/guards/storybook-crawler-refusal.test.ts` guards the files.
   */
  it('sends noindex and ACAO on every URL it serves', async () => {
    // A document and a build asset: the second carries no document, so a `<meta robots>` could
    // not have covered it. That is why the header, not a tag, holds the policy.
    const pages = await Promise.all([fetchPage('/'), fetchPage('/index.json')])

    for (const page of pages) {
      expect(page.headers.get('x-robots-tag'), `${page.finalUrl} should send it`).toMatch(
        /noindex/i,
      )
      // The sibling header on the same rule. Pages supplied this by default and Workers does
      // not, so only a deployment can show the move kept it — and `*, *` is what a second
      // matching rule would serve (#184). sydevs/SahajCloud#913 reads these assets
      // cross-origin.
      expect(
        page.headers.get('access-control-allow-origin'),
        `${page.finalUrl} should send it`,
      ).toBe('*')
    }
  })

  it('serves a real robots.txt, not the app shell', async () => {
    const res = await fetchPage('/robots.txt')

    expect(res.status, '/robots.txt should return 200').toBe(200)
    // The Worker answers an unmatched path with `index.html`, so HTML here means the file never
    // reached the build output.
    expect(res.contentType, '/robots.txt should not be the app shell').not.toContain('text/html')
    // The wildcard group specifically: a `Disallow: /` anywhere in the file would also match a
    // narrow group, with `*` left open. The guard spec parses the groups properly.
    expect(res.html, '/robots.txt should refuse every crawler').toMatch(
      /^User-agent: \*\nDisallow: \/$/m,
    )
  })
})
