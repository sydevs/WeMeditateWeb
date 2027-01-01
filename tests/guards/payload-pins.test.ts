/**
 * Every `@payloadcms/*` dependency takes SahajCloud's own `payload` version, exact and in one bump
 * (`AGENTS.md`). A caret carried the live-preview transport ahead of the CMS that mints its
 * `postMessage` (#222 did; #248 restored the pin), and a split bump does the same, because
 * `live-preview-react@<v>` depends on exactly `live-preview@<v>`.
 *
 * No version is named here on purpose: which one is correct is SahajCloud's answer, not this
 * repo's.
 */
import { readFileSync } from 'node:fs'

import { describe, it, expect } from 'vitest'

const { dependencies } = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
) as { dependencies: Record<string, string> }

const lockfile = readFileSync(new URL('../../pnpm-lock.yaml', import.meta.url), 'utf8')

const PINNED = Object.keys(dependencies).filter((name) => name.startsWith('@payloadcms/'))

describe('the @payloadcms pins', () => {
  // The floor is what keeps the per-package check from passing on an empty set: `it.each([])`
  // registers no test and reports green.
  it('finds the whole family in the dependencies', () => {
    expect(PINNED.length).toBeGreaterThanOrEqual(4)
  })

  it.each(PINNED)('pins %s at the version the others take', (name) => {
    expect(dependencies[name]).toBe(dependencies[PINNED[0]])
  })

  it('pins that version exact, with no range prefix', () => {
    expect(dependencies[PINNED[0]]).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it('leaves one copy of the live-preview transport in the lockfile', () => {
    const resolved = [
      ...new Set(
        [...lockfile.matchAll(/'@payloadcms\/live-preview@(\d+\.\d+\.\d+)'/g)].map((m) => m[1]),
      ),
    ]

    expect(resolved).toEqual([dependencies['@payloadcms/live-preview']])
  })

  // `server/sahajcloud/content-index.ts` parses a query that the SDK then writes back out.
  it('pins qs-esm at the one copy the SDK resolves', () => {
    const resolved = [
      ...new Set([...lockfile.matchAll(/^ {2}qs-esm@(\d+\.\d+\.\d+)/gm)].map((m) => m[1])),
    ]

    expect(resolved).toEqual([dependencies['qs-esm']])
  })
})
