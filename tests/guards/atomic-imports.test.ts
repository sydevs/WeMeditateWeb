/**
 * A component imports only from its own atomic level or a lower one.
 *
 * Atoms compose into molecules, molecules into organisms, organisms into
 * templates. An import running the other way makes the lower level depend on
 * the higher one, so the higher one can no longer be changed, moved or deleted
 * without reaching under it. A contract a lower level shares with a higher
 * one lives at the lower level, where both can import it.
 *
 * Read from the source, because an import is a fact about the code and a
 * render never shows one.
 */

import { describe, it, expect } from 'vitest'
import { join, relative, sep } from 'node:path'
import { readSource, repoRoot, resolveModule, sourceFiles, specifiers } from './_source-scan'

const LEVELS = ['atoms', 'molecules', 'organisms', 'templates'] as const

/** The atomic level a repo path sits in, or `null` outside the four. */
function levelOf(path: string): number | null {
  const [root, level] = path.split(sep)

  return root === 'components' ? LEVELS.indexOf(level as (typeof LEVELS)[number]) : null
}

/**
 * Whether `target` is the one module a level offers the rest of the repo.
 * `resolveModule` answers the directory for a barrel import, because a
 * directory exists before any extension is tried.
 */
function isBarrel(target: string, level: number): boolean {
  const dir = join('components', LEVELS[level])

  return target === dir || target === join(dir, 'index.ts')
}

/** `file:specifier` for every import in `file` that reaches a higher level. */
function upwardImports(file: string): string[] {
  const path = relative(repoRoot, file)
  const own = levelOf(path)

  if (own === null || own < 0) {
    return []
  }

  return specifiers(readSource(file))
    .map((specifier) => specifier.text)
    .filter((specifier) => {
      const target = resolveModule(file, specifier)

      return target !== null && (levelOf(target) ?? -1) > own
    })
    .map((specifier) => `${path}: ${specifier}`)
}

/**
 * `file:specifier` for every import in `file` that enters another level past
 * its barrel.
 */
function pastTheBarrel(file: string): string[] {
  const path = relative(repoRoot, file)
  const own = levelOf(path)

  return specifiers(readSource(file))
    .map((specifier) => specifier.text)
    .filter((specifier) => {
      const target = resolveModule(file, specifier)
      const level = target === null ? null : levelOf(target)

      return (
        target !== null && level !== null && level >= 0 && level !== own && !isBarrel(target, level)
      )
    })
    .map((specifier) => `${path}: ${specifier}`)
}

describe('atomic imports', () => {
  const files = sourceFiles(['components/**/*.ts', 'components/**/*.tsx'])

  it('scans the component tree (the guard is not silently empty)', () => {
    expect(files.filter((file) => levelOf(relative(repoRoot, file)) === 0).length).toBeGreaterThan(
      20,
    )
  })

  it('no component imports from a level above its own', () => {
    expect(files.flatMap(upwardImports)).toEqual([])
  })
})

/**
 * A level is entered through its barrel, and the barrel is what a reader of
 * `components/<level>/index.ts` can trust: every line is a component the rest
 * of the repo renders, and nothing else at that level is reachable. `pnpm
 * knip` holds the other direction — a line no caller imports fails the gate —
 * so the two together keep the barrel from drifting into a list of whatever
 * someone happened to import through it (#430).
 *
 * A story and a spec are exempt, as they are from the owned-package bans in
 * `eslint.config.js`: each reaches for the implementation its subject wraps.
 * `sourceFiles` drops both.
 */
describe('the level barrel', () => {
  const files = sourceFiles([
    'components/**/*.ts',
    'components/**/*.tsx',
    'hooks/**/*.ts',
    'hooks/**/*.tsx',
    'layouts/**/*.ts',
    'layouts/**/*.tsx',
    'lib/**/*.ts',
    'lib/**/*.tsx',
    'pages/**/*.ts',
    'pages/**/*.tsx',
  ])

  it('scans past the component tree (the guard is not silently empty)', () => {
    expect(
      files.filter((file) => levelOf(relative(repoRoot, file)) === null).length,
    ).toBeGreaterThan(20)
  })

  it('is the only way into a level from outside it', () => {
    expect(files.flatMap(pastTheBarrel)).toEqual([])
  })
})
