/**
 * `docs/which-component.md` is what an agent reads to pick a component, and the library draws it
 * as a page. A name there that no component carries sends the reader to something that is gone.
 */

import { readFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { repoRoot, sourceFiles } from './_source-scan'

const table = readFileSync(join(repoRoot, 'docs/which-component.md'), 'utf8')

// A component is a `<Name>.tsx` in a folder of its own name.
const components = new Set(
  sourceFiles(['components/{atoms,molecules,organisms}/**/*.tsx'])
    .filter((file) => basename(file, '.tsx') === basename(dirname(file)))
    .map((file) => basename(file, '.tsx')),
)

describe('docs/which-component.md', () => {
  const named = [...new Set([...table.matchAll(/`([A-Z][A-Za-z]+)`/g)].map((match) => match[1]))]

  // An empty list would make the assertion below pass on nothing.
  it('finds the names and the components', () => {
    expect(named.length).toBeGreaterThan(10)
    expect(components.size).toBeGreaterThan(10)
  })

  it('names only components that exist', () => {
    expect(named.filter((name) => !components.has(name))).toEqual([])
  })
})
