/**
 * `vike-react` is pinned exact, below the first version that peer-requires `vike` 0.5
 * (`AGENTS.md`). The lockfile alone was holding that back, so any resolve that did not replay it
 * carried the pair apart, and only `pnpm knip` and `pnpm build` refused the result.
 *
 * No version is named here on purpose: the pin moves when `vike` does.
 */
import { readFileSync } from 'node:fs'

import { describe, it, expect } from 'vitest'

const { dependencies } = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
) as { dependencies: Record<string, string> }

const lockfile = readFileSync(new URL('../../pnpm-lock.yaml', import.meta.url), 'utf8')

const resolvedOnce = (name: string) => {
  const found = [
    ...new Set(
      [...lockfile.matchAll(new RegExp(`^ {2}${name}@(\\d+\\.\\d+\\.\\d+):$`, 'gm'))].map(
        (match) => match[1],
      ),
    ),
  ]

  expect(found).toHaveLength(1)

  return found[0]
}

const order = (a: string, b: string) => {
  const left = a.split('.').map(Number)
  const right = b.split('.').map(Number)
  const at = left.findIndex((part, index) => part !== right[index])

  return at === -1 ? 0 : left[at] - right[at]
}

describe('the vike-react pin', () => {
  it('is exact, with no range prefix', () => {
    expect(dependencies['vike-react']).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it('resolves to a vike-react the resolved vike satisfies', () => {
    const vikeReact = resolvedOnce('vike-react')
    const vike = resolvedOnce('vike')

    const block = lockfile.slice(lockfile.indexOf(`  vike-react@${vikeReact}:`))
    const floor = /\n {6}vike: '>=(\d+\.\d+\.\d+)'/.exec(block.slice(0, 400))?.[1]

    expect(floor).toBeDefined()
    expect(order(floor as string, vike)).toBeLessThanOrEqual(0)
  })
})
