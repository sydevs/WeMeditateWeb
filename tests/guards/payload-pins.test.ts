/**
 * The four `@payloadcms/*` packages are pinned to SahajCloud's own `payload` version rather than
 * the newest published one, and move together in a single bump (`AGENTS.md`).
 *
 * A caret on any of them is the #222 breakage: a fresh resolve carried the live-preview transport
 * ahead of the CMS that mints its `postMessage`, and #223 restored the exact pin. Splitting the
 * four across versions is the other half, because `live-preview-react@<v>` depends on exactly
 * `live-preview@<v>` — so `pnpm-lock.yaml` then carries two copies of the transport and the hook
 * merges against the wrong one.
 *
 * Only the shape is asserted. Which version is correct is SahajCloud's answer, read from its
 * `package.json` on `main`, so naming one here would just rot at the next bump.
 */
import { readFileSync } from 'node:fs'

import { describe, it, expect } from 'vitest'

const PINNED = [
  '@payloadcms/live-preview',
  '@payloadcms/live-preview-react',
  '@payloadcms/richtext-lexical',
  '@payloadcms/sdk',
] as const

const { dependencies } = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
) as { dependencies: Record<string, string> }

const lockfile = readFileSync(new URL('../../pnpm-lock.yaml', import.meta.url), 'utf8')

describe('the @payloadcms pins', () => {
  it.each(PINNED)('pins %s exact, with no range prefix', (name) => {
    expect(dependencies[name]).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it('holds all four at one version', () => {
    const versions = PINNED.map((name) => dependencies[name])

    expect(new Set(versions).size).toBe(1)
  })

  it('leaves one copy of the live-preview transport in the lockfile', () => {
    const resolved = new Set(
      [...lockfile.matchAll(/'@payloadcms\/live-preview@(\d+\.\d+\.\d+)'/g)].map((m) => m[1]),
    )

    expect([...resolved]).toEqual([dependencies['@payloadcms/live-preview']])
  })
})
