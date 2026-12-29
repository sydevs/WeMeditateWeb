/**
 * `pnpm ladle:build` still builds the component library, under its old name.
 *
 * The `wemeditate-design` Worker's build command lives in the Cloudflare dashboard, one value
 * for `main` and for every branch, and it reads `pnpm ladle:build`. Until that value changes,
 * dropping the alias fails every design build, and nothing but a Cloudflare build log says so
 * (docs/cloudflare-previews-ci.md). Delete this file with the alias.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'
import { repoRoot } from './_source-scan'

const { scripts } = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')) as {
  scripts: Record<string, string>
}

const design = readFileSync(join(repoRoot, 'wrangler.design.jsonc'), 'utf8')

describe('the component library build', () => {
  it('answers to the name Workers Builds still calls', () => {
    expect(scripts['ladle:build']).toBe('pnpm storybook:build')
  })

  it('writes the directory the design Worker serves', () => {
    const directory = design.match(/"directory":\s*"([^"]+)"/)?.[1]

    expect(directory).toBeTruthy()
    expect(scripts['storybook:build']).toBe(`storybook build --output-dir ${directory}`)
  })
})
