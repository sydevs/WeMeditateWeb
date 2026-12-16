/**
 * Tailwind's preflight sets `list-style: none` on every `ol`, `ul` and `menu` in the tree, and
 * VoiceOver reads that as a plain group — no item count, no position. So every list here spells
 * `role="list"`, which is what `docs/rules/design-system.md` states (#289).
 *
 * Run against the source: the reset is a fact about the compiled stylesheet, and jsdom computes
 * no CSS, so a render cannot see it.
 */

import { describe, it, expect } from 'vitest'
import ts from 'typescript'
import { relative } from 'node:path'
import {
  componentGlobs,
  lineAt,
  parse,
  readSource,
  repoRoot,
  sourceFiles,
  walk,
} from './_source-scan'

/** The three tags preflight strips, in the spelling JSX uses for a host element. */
const LISTS = ['ul', 'ol', 'menu']

function roleOf(element: ts.JsxOpeningLikeElement, file: ts.SourceFile): string {
  const role = element.attributes.properties.find(
    (property): property is ts.JsxAttribute =>
      ts.isJsxAttribute(property) && property.name.getText(file) === 'role',
  )

  return role?.initializer?.getText(file) ?? ''
}

/** 1-based line numbers of every list element in `source` that does not spell its role. */
export function scan(source: string): number[] {
  const file = parse(source)
  const lines: number[] = []

  walk(file, (node) => {
    if (!ts.isJsxOpeningElement(node) && !ts.isJsxSelfClosingElement(node)) return
    if (!LISTS.includes(node.tagName.getText(file))) return
    if (roleOf(node, file).includes('list')) return

    lines.push(lineAt(source, node.getStart(file)))
  })

  return lines
}

/** Every list element in the tree, role or not. */
function listElements(): string[] {
  return sourceFiles(componentGlobs).flatMap((file) => {
    const source = readSource(file)
    const parsed = parse(source)
    const hits: string[] = []

    walk(parsed, (node) => {
      if (!ts.isJsxOpeningElement(node) && !ts.isJsxSelfClosingElement(node)) return
      if (!LISTS.includes(node.tagName.getText(parsed))) return

      hits.push(`${relative(repoRoot, file)}:${lineAt(source, node.getStart(parsed))}`)
    })

    return hits
  })
}

describe('list roles', () => {
  it('scans the component tree (the guard is not silently empty)', () => {
    expect(sourceFiles(componentGlobs).length).toBeGreaterThan(20)
  })

  it('finds the lists it is here to check', () => {
    // A tag name that matched nothing would make the assertion below pass on an
    // empty set, which is the failure this guard exists to prevent.
    expect(listElements().length).toBeGreaterThanOrEqual(5)
  })

  it('every list spells role="list"', () => {
    const findings = sourceFiles(componentGlobs).flatMap((file) =>
      scan(readSource(file)).map((line) => `${relative(repoRoot, file)}:${line}`),
    )

    expect(findings).toEqual([])
  })

  it('catches every spelling it claims to catch', () => {
    const sample = [
      // The defect: a list preflight strips, with nothing restoring its semantics.
      '<ul className="space-y-2"><li /></ul>',
      '<ol><li /></ol>',
      '<menu><li /></menu>',
      // The role spelled, in either quoting.
      '<ul role="list"><li /></ul>',
      "<ol role={'list'}><li /></ol>",
      // A role that is not `list` leaves the semantics gone.
      '<ul role="presentation"><li /></ul>',
      // Not a list: `Playlist` is a component, whatever it renders.
      '<Playlist />',
      '<div className="space-y-2" />',
    ]

    expect(sample.map((source) => scan(source).length)).toEqual([1, 1, 1, 0, 0, 1, 0, 0])
  })
})
