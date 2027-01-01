/**
 * Zod reaches the server and nothing else.
 *
 * The response schemas live in `lib/` so a component can name the types they infer, and the types
 * alone: `import type` is erased, so the module never enters the browser graph. A plain `import`
 * of the same path pulls Zod into every visitor's bundle instead, and nothing else says so —
 * `tsc` accepts it, ESLint accepts it, and the evidence is a bundle nobody weighs.
 *
 * `docs/rules/zod-validation.md` owns the rule.
 */
import { describe, it, expect } from 'vitest'
import { relative } from 'node:path'
import { readSource, repoRoot, resolveModule, sourceFiles, specifiers } from './_source-scan'

/** The schema modules a browser-loadable file may name, and only as a type. */
const SCHEMA_MODULES = [
  'lib/atlas/responses.ts',
  'lib/content/responses.ts',
  'lib/readable-rows.ts',
]

/**
 * Whether a specifier names a schema module, by where it resolves rather than how it is spelled.
 * A sibling reaches `./responses`, which no list of alias spellings matches.
 */
function namesSchema(from: string, specifier: string): boolean {
  const module = resolveModule(from, specifier)

  return module !== null && SCHEMA_MODULES.includes(module)
}

/** What a browser can load, as `eslint.config.js` spells it, less the files that never ship. */
const CLIENT_FILES = [
  'components/**/*.{ts,tsx}',
  'hooks/**/*.{ts,tsx}',
  'layouts/**/*.{ts,tsx}',
  'lib/**/*.{ts,tsx}',
  'pages/**/*.{ts,tsx}',
  'types/**/*.{ts,tsx}',
]

/**
 * A data loader Vike runs only on the server, which the same globs match. These may hold a value
 * import, as `eslint.config.js` lets them reach `@/server/*`.
 */
const SERVER_SIDE = /(\/\+data\.ts|\/\+onBeforeRender\.ts|\/_[^/]*\.ts)$/

const isUnshipped = (path: string) => /\.(test|stories)\.tsx?$/.test(path) || SERVER_SIDE.test(path)

/** Every `<path>:<module>` where a browser-loadable file imports a schema module for its value. */
function valueImports(): string[] {
  const found: string[] = []

  for (const file of sourceFiles(CLIENT_FILES)) {
    const path = relative(repoRoot, file)

    // A schema module may import another: neither is loaded by a browser.
    if (isUnshipped(path) || SCHEMA_MODULES.includes(path)) continue
    const source = readSource(file)

    for (const { text, typeOnly } of specifiers(source)) {
      if (!typeOnly && namesSchema(file, text)) {
        found.push(`${path}:${text}`)
      }
    }
  }

  return found
}

describe('a schema module', () => {
  it('is named by a browser-loadable file only as a type', () => {
    expect(valueImports()).toEqual([])
  })

  it('is named at all, so this guard is not watching an empty set', () => {
    const typeImports = sourceFiles(CLIENT_FILES).filter((file) =>
      specifiers(readSource(file)).some(({ text }) => namesSchema(file, text)),
    )

    expect(typeImports.length).toBeGreaterThan(0)
  })
})
