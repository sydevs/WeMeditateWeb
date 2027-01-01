/**
 * Only the atlas reads ask SahajCloud as another service.
 *
 * Every `sahajCloudFetch*` takes its options last, and `apiKey` there names the key that signs the
 * read. `PUBLIC__SAHAJ_ATLAS_KEY` is the only value anyone passes, and it ships in the map page's
 * HTML — so a content read that accepted it would be a read anyone could make. The restriction is
 * otherwise invisible: `tsc` accepts a key at every call site.
 */
import { describe, it, expect } from 'vitest'
import ts from 'typescript'
import { relative } from 'node:path'
import { lineAt, parse, readSource, repoRoot, sourceFiles, walk } from './_source-scan'

/** The only file whose reads name a service other than this site's. */
const ATLAS_READS = 'server/sahajcloud/atlas.ts'

/**
 * The readers themselves, where the only call forwards its own caller's options. Nothing there can
 * name a service: the second test holds that the key is spelled in the atlas reads alone.
 */
const READERS = 'server/sahajcloud/fetch.ts'

const SIGNED_READS = new Set(['sahajCloudFetch', 'sahajCloudFetchOptional', 'sahajCloudFetchList'])

/** What the callee is written as, for a bare call and a namespaced one alike. */
function calleeName(expression: ts.Expression): string {
  if (ts.isIdentifier(expression)) return expression.text
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text

  return ''
}

/**
 * Whether this call may name a key — an `apiKey` in the options object every reader takes last.
 *
 * ⚠ Options the guard cannot read count as naming one. Matching only a literal would let a call
 * passing a prepared object through a variable hand the atlas key to a content read unseen.
 */
function passesAKey(node: ts.CallExpression): boolean {
  const options = node.arguments[3]

  if (!options) return false
  if (!ts.isObjectLiteralExpression(options)) return true

  return options.properties.some((property) => {
    // A spread carries no name and a computed one is not a name this parse can read: either may
    // hold the key, so both count as naming it.
    if (!property.name || ts.isComputedPropertyName(property.name)) return true

    return property.name.getText() === 'apiKey'
  })
}

/** Whether {@link passesAKey} reads a key in the one signed read this snippet calls. */
function detectsKey(call: string): boolean {
  const tree = parse(call)
  let found = false

  walk(tree, (node) => {
    if (ts.isCallExpression(node) && SIGNED_READS.has(calleeName(node.expression))) {
      found ||= passesAKey(node)
    }
  })

  return found
}

/** Every `sahajCloudFetch*` call that passes a key, as `<path>:<line>`. */
function callsPassingAKey(): string[] {
  const found: string[] = []

  for (const file of sourceFiles(['server/**/*.ts', 'pages/**/*.ts', 'lib/**/*.ts'])) {
    if (relative(repoRoot, file) === READERS) continue
    const source = readSource(file)

    if (![...SIGNED_READS].some((name) => source.includes(name))) continue

    const tree = parse(source)

    walk(tree, (node) => {
      if (!ts.isCallExpression(node)) return
      if (!SIGNED_READS.has(calleeName(node.expression))) return
      // `(path, label, schema)` is this site's own key. A named one is another service's.
      if (!passesAKey(node)) return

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

  it.each([
    'sahajCloudFetch(p, l, s, { apiKey: k })',
    'sahajCloudFetch(p, l, s, options)',
    'sahajCloudFetch(p, l, s, { ...options })',
    "sahajCloudFetch(p, l, s, { ['api' + 'Key']: k })",
  ])('is seen in `%s`, however the options are written', (call) => {
    expect(detectsKey(call)).toBe(true)
  })

  it('is not read into options that name none', () => {
    expect(detectsKey("sahajCloudFetchList(p, l, s, { rows: 'urls' })")).toBe(false)
    expect(detectsKey('sahajCloudFetch(p, l, s)')).toBe(false)
  })

  it('names the atlas key and never the server key', () => {
    const source = readSource(`${repoRoot}/${ATLAS_READS}`)

    expect(source).not.toContain('SAHAJCLOUD_API_KEY')
    expect(source.match(/import\.meta\.env\.PUBLIC__SAHAJ_ATLAS_KEY/g) ?? []).toHaveLength(2)
  })
})
