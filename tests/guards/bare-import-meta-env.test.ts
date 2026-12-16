/**
 * No module Vike transforms may name `import.meta.env` without a property after it.
 *
 * Vike replaces a bare `import.meta.env` with `null` across the whole module text, so
 * `import.meta.env?.DEV` is served as `null?.DEV` and the guard it fronts is dead in every
 * environment. Two dev-only diagnostics were off that way — i18next's missing-key reporter and
 * the `Link` atom's refused-href warning — and both read as working code (#442).
 *
 * Run against the source with comments intact, and on the raw file rather than `readSource`:
 * Vike's replacement is a regex over the module text, so a JSDoc mention is rewritten too, and
 * blanking comments would hide the spelling that names a third file.
 */

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { relative } from 'node:path'
import { lineAt, repoRoot, sourceFiles } from './_source-scan'

/**
 * Vike's `isUserLand` is the whole repo bar `node_modules`, so every directory the app imports
 * from is in scope. `tests/`, `eslint-rules/` and the root configs are not: vitest, ESLint and
 * Vite's own config loader run no Vike plugin, which is why both defects survived the suite.
 */
const SOURCE_GLOBS = ['components', 'hooks', 'layouts', 'lib', 'pages', 'server', 'types'].flatMap(
  (dir) => [`${dir}/**/*.ts`, `${dir}/**/*.tsx`],
)

/**
 * Vike's own pattern, copied from
 * `node_modules/vike/dist/node/vite/plugins/pluginReplaceConstantsEnvVars.js`. The `(?!\.)` is
 * what makes `import.meta.env.DEV` fine and `import.meta.env?.DEV` a hit.
 */
const BARE_ENV = /\bimport\.meta\.env(?!\.)/g

/** Repo-relative paths that may name it bare, and why each is allowed to. */
const ALLOWED: Record<string, string> = {
  'types/vike.d.ts':
    'a `.d.ts` reaches no module graph, so Vite never transforms it and Vike never rewrites it',
}

/** 1-based line numbers of every bare `import.meta.env` in `source`. */
export function scan(source: string): number[] {
  const lines: number[] = []

  BARE_ENV.lastIndex = 0
  for (let match = BARE_ENV.exec(source); match; match = BARE_ENV.exec(source)) {
    lines.push(lineAt(source, match.index))
  }

  return lines
}

/** The file as Vike reads it: comments and all. */
function raw(file: string): string {
  return readFileSync(file, 'utf8')
}

describe('bare import.meta.env', () => {
  it('scans the transformed tree (the guard is not silently empty)', () => {
    expect(sourceFiles(SOURCE_GLOBS).length).toBeGreaterThan(100)
  })

  it('no transformed module names it bare', () => {
    const findings = sourceFiles(SOURCE_GLOBS).flatMap((file) => {
      const path = relative(repoRoot, file)

      return path in ALLOWED ? [] : scan(raw(file)).map((line) => `${path}:${line}`)
    })

    expect(findings).toEqual([])
  })

  it('every allowed path still exists, and still names it bare', () => {
    // An entry kept after its mention is gone exempts the whole file from the
    // next one, silently.
    for (const path of Object.keys(ALLOWED)) {
      expect(scan(raw(`${repoRoot}/${path}`))).not.toEqual([])
    }
  })

  it('catches every spelling it claims to catch', () => {
    // Without this, a broken regex would make the assertion above pass forever.
    const sample = [
      // The defect, and the prose that names a file carrying no defective code.
      'if (!safe && import.meta.env?.DEV) {',
      ' * - baseURL: import.meta.env (build-time)',
      'const env = import.meta.env',
      // A property access: Vike rewrites these statically, which is the fix.
      'if (!safe && import.meta.env.DEV) {',
      ' * reads them through `import.meta.env.PUBLIC__*`',
      // Not this expression at all.
      'import.meta.hot?.accept()',
      'const { env } = process',
    ]

    expect(sample.map((s) => scan(s).length)).toEqual([1, 1, 1, 0, 0, 0, 0])
  })
})
