/**
 * Shared plumbing for the guards, and for `layouts/tailwind.test.ts`.
 *
 * Each one answers a question about the source text rather than about a
 * rendered component, so they need the same things: the repo root, the theme
 * stylesheet, a file list, and a way to ignore a region. Kept here so the
 * non-obvious comment regex, the path to the theme and the way Tailwind's own
 * stylesheets resolve each have one definition. A region only one guard must
 * ignore belongs in that guard.
 */

import ts from 'typescript'
import { existsSync, globSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { compile } from 'tailwindcss'

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** Whether a file is the library's own kit, whose fixtures and imports are no use by the app. */
export const isStoryKit = (file: string): boolean =>
  file.startsWith(join(repoRoot, 'components', 'storybook') + sep)

/** The directory `layouts/tailwind.css`'s own `@import` and `@source` resolve against. */
export const layoutsDir = join(repoRoot, 'layouts')

/** `layouts/tailwind.css` — the `@theme` block, and the `@source` scan set. */
export const themeStylesheet = readFileSync(join(layoutsDir, 'tailwind.css'), 'utf8')

/**
 * Blanks every match of `pattern`, keeping the newlines, so a reported line
 * number still points at the real line.
 */
export function blank(source: string, pattern: RegExp): string {
  return source.replace(pattern, (match) => match.replace(/[^\n]/g, ' '))
}

/**
 * Blanks comments. A `t('tab.sub.key')` or an `aria-label="Close"` inside a
 * JSDoc example is documentation, not a call site.
 *
 * The `(^|[^:])` guard on the line-comment branch is what stops `https://`
 * inside a string from blanking the rest of the line.
 */
export function stripComments(source: string): string {
  return blank(source, /\/\*[\s\S]*?\*\//g).replace(
    /(^|[^:])\/\/[^\n]*/g,
    (match, lead: string) => lead + ' '.repeat(match.length - lead.length),
  )
}

/**
 * Resolves the stylesheets `layouts/tailwind.css` imports, for Tailwind's
 * `compile()` and `__unstable__loadDesignSystem()` alike. The bare
 * `tailwindcss` specifier is the non-obvious half: it must resolve to the
 * package's `index.css`, never to its `main`.
 */
export async function loadTailwindStylesheet(
  id: string,
  base: string,
): Promise<{ content: string; base: string; path: string }> {
  const path = createRequire(import.meta.url).resolve(
    id === 'tailwindcss' ? 'tailwindcss/index.css' : id,
    { paths: [base] },
  )

  return { content: readFileSync(path, 'utf8'), base: dirname(path), path }
}

/** The CSS the real stylesheet emits for these classes. */
export async function buildTheme(candidates: string[]): Promise<string> {
  const compiler = await compile(themeStylesheet, {
    base: layoutsDir,
    loadStylesheet: loadTailwindStylesheet,
  })

  return compiler.build(candidates)
}

/** Every declaration under `selector`, across all the blocks that use it. */
export const cssRule = (css: string, selector: string): string =>
  [
    ...css.matchAll(
      new RegExp(`(?:^|[\\s}])${selector.replace(/[.:]/g, '\\$&')}\\s*\\{([^}]*)\\}`, 'g'),
    ),
  ]
    .map(([, block]) => block)
    .join('')

/**
 * The tree the guards about a component scan. One definition, so a new
 * top-level directory does not reach some guards and not others.
 *
 * `COMPONENT_FILES` in `eslint.config.js` names the same three directories and
 * must be updated alongside: that file is plain JS loaded before any transpile,
 * so it cannot import this.
 */
export const componentGlobs = ['components/**/*.tsx', 'layouts/**/*.tsx', 'pages/**/*.tsx']

/**
 * Every source file matching `globs`, minus stories and tests — both supply
 * their own fixture copy on purpose.
 */
export function sourceFiles(globs: string[]): string[] {
  return globs.flatMap((pattern) =>
    globSync(pattern, { cwd: repoRoot })
      .map((file) => join(repoRoot, file))
      .filter((file) => !file.endsWith('.stories.tsx') && !/\.test\.tsx?$/.test(file)),
  )
}

/** A file's source with comments blanked. */
export function readSource(file: string): string {
  return stripComments(readFileSync(file, 'utf8'))
}

/** 1-based line number of an index into a source string. */
export function lineAt(source: string, index: number): number {
  return source.slice(0, index).split('\n').length
}

/**
 * Parses TSX syntax only — no program, no type checker — so it costs one parse
 * per file. `setParentNodes`, because a guard resolving a use site walks up
 * from it.
 */
export function parse(source: string): ts.SourceFile {
  return ts.createSourceFile('scan.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
}

/** Pre-order, so a visitor sees a node before anything it contains. */
export function walk(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node)
  node.forEachChild((child) => walk(child, visit))
}

/**
 * The repo-relative module a relative or `@/` specifier names, or null for a
 * package. Both spellings reach the same file, so a guard that reads one must
 * read the other: `eslint.config.js` forbids `../` outside a folder, which
 * leaves `@/` carrying every cross-folder import.
 */
export function resolveModule(from: string, specifier: string): string | null {
  if (!specifier.startsWith('.') && !specifier.startsWith('@/')) return null
  const base = specifier.startsWith('@/')
    ? join(repoRoot, specifier.slice(2))
    : resolve(dirname(from), specifier)
  const file = ['', '.ts', '.tsx', '/index.ts'].map((ext) => base + ext).find(existsSync)

  return file ? relative(repoRoot, file) : null
}

/** A module specifier a source file names. */
export interface ModuleSpecifier {
  /** The specifier as written. */
  text: string
  /**
   * Erased before the bundler sees it, so it reaches no bundle: `import type`,
   * `export type`, or an `import('…')` type.
   */
  typeOnly: boolean
}

/** Every module specifier `source` names: imports, re-exports, `import()` and `import('…')` types. */
export function specifiers(source: string): ModuleSpecifier[] {
  const found: ModuleSpecifier[] = []

  walk(parse(source), (node) => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      found.push({
        text: node.moduleSpecifier.text,
        typeOnly: ts.isImportDeclaration(node)
          ? Boolean(node.importClause?.isTypeOnly)
          : node.isTypeOnly,
      })
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      found.push({ text: node.arguments[0].text, typeOnly: false })
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteral(node.argument.literal)
    ) {
      found.push({ text: node.argument.literal.text, typeOnly: true })
    }
  })

  return found
}
