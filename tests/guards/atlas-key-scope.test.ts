/**
 * Only the atlas reads ask SahajCloud as another service.
 *
 * `sahajCloudFetch` and `sahajCloudFetchOptional` take an optional third argument naming the key
 * that signs the read. `PUBLIC__SAHAJ_ATLAS_KEY` is the only value anyone passes, and it ships in
 * the map page's HTML — so a content read that accepted it would be a read anyone could make. The
 * restriction is otherwise invisible: `tsc` accepts a third argument at every call site.
 */
import { describe, it, expect } from 'vitest'
import ts from 'typescript'
import { relative } from 'node:path'
import { lineAt, parse, readSource, repoRoot, sourceFiles, walk } from './_source-scan'

/** The only file whose reads name a service other than this site's. */
const ATLAS_READS = 'server/sahajcloud/atlas.ts'

const SIGNED_READS = new Set(['sahajCloudFetch', 'sahajCloudFetchOptional'])

/** What the callee is written as, for a bare call and a namespaced one alike. */
function calleeName(expression: ts.Expression): string {
  if (ts.isIdentifier(expression)) return expression.text
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text

  return ''
}

/** Every `sahajCloudFetch*` call that passes a key, as `<path>:<line>`. */
function callsPassingAKey(): string[] {
  const found: string[] = []

  for (const file of sourceFiles(['server/**/*.ts', 'pages/**/*.ts', 'lib/**/*.ts'])) {
    const source = readSource(file)

    if (![...SIGNED_READS].some((name) => source.includes(name))) continue

    const tree = parse(source)

    walk(tree, (node) => {
      if (!ts.isCallExpression(node)) return
      if (!SIGNED_READS.has(calleeName(node.expression))) return
      // `(path, label)` is this site's own key. A third argument is another service's.
      if (node.arguments.length < 3) return

      found.push(`${relative(repoRoot, file)}:${lineAt(source, node.getStart(tree))}`)
    })
  }

  return found
}

describe('a SahajCloud read signed with another service key', () => {
  it('appears only in the atlas reads', () => {
    const callers = [...new Set(callsPassingAKey().map((hit) => hit.split(':')[0]))]

    // Without this the test passes on a repo where nothing passes a key at all.
    expect(callers, 'the atlas reads should pass one').toContain(ATLAS_READS)
    expect(callers, 'no other read may name another service').toEqual([ATLAS_READS])
  })

  it('names the atlas key and never the server key', () => {
    const source = readSource(`${repoRoot}/${ATLAS_READS}`)

    expect(source).not.toContain('SAHAJCLOUD_API_KEY')
    expect(source.match(/import\.meta\.env\.PUBLIC__SAHAJ_ATLAS_KEY/g) ?? []).toHaveLength(2)
  })
})
