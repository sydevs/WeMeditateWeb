/**
 * What `pnpm lint` and `prettier --write .` reach.
 *
 * `pnpm lint` fails on a single warning, and Claude Code checks out whole branches under
 * `.claude/worktrees/`. Prettier learns that from .gitignore; ESLint does not, so without its own
 * ignore the gate fails on another branch's warnings, and `eslint --fix` rewrites that branch.
 * Prettier's own ignores leave generated files to their generators, Markdown's code samples
 * intact, and a protected path to an attended write. Those ignores are load-bearing because
 * `pnpm lint` ends in `prettier --check .`: ESLint's prettier rule reaches only the files ESLint
 * lints, which leaves the CSS, the JSONC and the JSON this repo also formats unheld.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'
import { ESLint } from 'eslint'
import { getFileInfo } from 'prettier'

const root = fileURLToPath(new URL('../../', import.meta.url))

describe('ESLint', () => {
  const eslint = new ESLint({ cwd: root })

  it('leaves a worktree under .claude/ to its own branch', async () => {
    expect(await eslint.isPathIgnored('.claude/worktrees/some-branch/lib/urls/urls.ts')).toBe(true)
  })

  it('still lints the app and its tooling', async () => {
    expect(await eslint.isPathIgnored('lib/urls/urls.ts')).toBe(false)
    expect(await eslint.isPathIgnored('scripts/a11y-summary.mjs')).toBe(false)
  })

  it('refuses a whole SahajCloud record outside the files that narrow one', async () => {
    const refusals = async (filePath: string) => {
      const [{ messages }] = await eslint.lintText(
        "import type { Lecture, WmWebConfig } from '@/types/payload/payload-types'\n\nexport type Both = Lecture | WmWebConfig\n",
        { filePath },
      )

      return messages.filter(({ ruleId }) => ruleId === 'no-restricted-imports').length
    }

    expect(await refusals('components/organisms/RichText/RichText.tsx')).toBe(2)
    expect(await refusals('lib/seo/content-seo.ts')).toBe(2)
    expect(await refusals('server/site-context.ts')).toBe(2)
    expect(await refusals('lib/content/records/lecture.ts')).toBe(0)
    expect(await refusals('server/sahajcloud/documents.ts')).toBe(0)
  })

  it('refuses a schema module, or Zod itself, where a browser would load it', async () => {
    const refusals = async (code: string, filePath: string) => {
      const [{ messages }] = await eslint.lintText(code, { filePath })

      return messages.filter(({ ruleId }) => ruleId === '@typescript-eslint/no-restricted-imports')
        .length
    }
    const value =
      "import { atlasSeoSchema } from '@/lib/atlas/responses'\n\nexport default atlasSeoSchema\n"
    const sibling =
      "import { lectureFeedCardSchema } from './responses'\n\nexport default lectureFeedCardSchema\n"
    const zod = "import { z } from 'zod'\n\nexport default z\n"
    const type =
      "import type { AtlasSeoResponse } from '@/lib/atlas/responses'\n\nexport type Seo = AtlasSeoResponse\n"

    expect(await refusals(value, 'pages/map/_components/AtlasContent.tsx')).toBe(1)
    expect(await refusals(sibling, 'lib/content/blocks.ts')).toBe(1)
    // An owner of some other package keeps this ban.
    expect(await refusals(zod, 'lib/seo/head-html.ts')).toBe(1)
    expect(await refusals(type, 'pages/map/_components/AtlasContent.tsx')).toBe(0)
    expect(await refusals(value, 'server/sahajcloud/atlas.ts')).toBe(0)
    expect(await refusals(zod, 'lib/content/responses.ts')).toBe(0)
  })

  /** Every Worker-scoped rule, not only the `server/**` globs naming `WORKER_ENTRY` today. */
  it("gives the Worker entry at the root a server file's rules", async () => {
    const workerScoped = async (file: string) => {
      const config = await eslint.calculateConfigForFile(file)

      return JSON.stringify([
        config?.rules?.['local/no-cache-lifetime'],
        config?.rules?.['no-restricted-imports'],
      ])
    }

    expect(await workerScoped('+server.ts')).toBe(await workerScoped('server/routes/index.ts'))
    expect(await workerScoped('+server.ts')).not.toBe(await workerScoped('lib/urls/urls.ts'))
  })
})

describe('Prettier', () => {
  const ignored = async (path: string) =>
    (await getFileInfo(`${root}${path}`, { ignorePath: `${root}.prettierignore` })).ignored

  it.each([
    'types/payload/payload-types.ts',
    'pnpm-lock.yaml',
    '.mcp.json',
    'AGENTS.md',
    'docs/rules/design-system.md',
  ])('leaves %s alone', async (path) => {
    expect(await ignored(path)).toBe(true)
  })

  it('formats the app, and the translation declaration a person writes', async () => {
    expect(await ignored('lib/urls/urls.ts')).toBe(false)
    expect(await ignored('lib/i18n/schema.json')).toBe(false)
  })
})

describe('the lint script', () => {
  const lint = JSON.parse(readFileSync(`${root}package.json`, 'utf8')).scripts.lint as string

  it('holds every formatted file, not only the ones ESLint lints', () => {
    expect(lint).toContain('prettier --check .')
  })

  it('still fails on a single ESLint warning', () => {
    expect(lint).toContain('--max-warnings 0')
  })
})

/**
 * knip's ignore list exists for the reason Prettier's does — a file whose writer is not a person
 * here — so it is held to the one shape that is safe.
 */
describe('knip', () => {
  const knip = JSON.parse(
    readFileSync(`${root}knip.json`, 'utf8').replace(/^\s*\/\/.*$/gm, ''),
  ) as { ignore?: string[] }

  /** What `contractSync` in sydevs/claude-workflow's loop-config.json copies into this repo. */
  const SYNCED = [
    'types/payload/payload-types.ts',
    'lib/live-preview/translation-preview.ts',
    'lib/atlas/atlas-url-contract.json',
  ]

  it('ignores only a file another repo writes', () => {
    for (const path of knip.ignore ?? []) expect(SYNCED).toContain(path)
  })

  it('ignores no folder, so a finding in our own code cannot hide behind one', () => {
    for (const path of knip.ignore ?? []) expect(path).not.toMatch(/\*|\/$/)
  })
})
