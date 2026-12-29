/**
 * The library's icon list shows the app's USAGE, not a catalogue: Lucide ships ~2,000 glyphs and
 * this app renders a dozen, so `components/storybook/icons.ts` lists what the app imports. That
 * list is the Foundations gallery and every `icon` control's choices.
 * ⚠ Stories and specs are deliberately excluded: counting a fixture's glyph would re-grow exactly
 * the rows this guard exists to keep out.
 */

import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { readSource, repoRoot, sourceFiles } from './_source-scan'

const LIST = join(repoRoot, 'components/storybook/icons.ts')

// Everything under `components/storybook/` is the library's own, and a fixture there is no use.
const APP_FILES = sourceFiles([
  'components/**/*.{ts,tsx}',
  'layouts/**/*.{ts,tsx}',
  'pages/**/*.{ts,tsx}',
  'hooks/**/*.{ts,tsx}',
  'lib/**/*.{ts,tsx}',
]).filter((file) => !file.includes('/components/storybook/'))

/** The icon names a file imports from lucide-react, ignoring the `LucideIcon` type. */
function lucideImports(source: string): string[] {
  return [...source.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+'lucide-react'/g)]
    .flatMap((match) => match[1].split(','))
    .map((raw) => raw.replace(/\btype\b/, '').trim())
    .filter((name) => name && name !== 'LucideIcon')
}

describe('the library icon list matches what the app renders', () => {
  const used = new Set(APP_FILES.flatMap((file) => lucideImports(readSource(file))))

  // The `ICONS` table, which ends where the icons that are ours begin.
  const listed = new Set(
    [
      ...readSource(LIST)
        .split('export const OUR_ICONS')[0]
        .matchAll(/\{ name: '([A-Za-z0-9]+)', Icon: [A-Za-z0-9]+ \}/g),
    ].map((match) => match[1]),
  )

  // An empty set would make both assertions below pass on nothing.
  it('finds both inventories', () => {
    expect(used.size).toBeGreaterThan(5)
    expect(listed.size).toBeGreaterThan(5)
  })

  it('lists every icon the app uses', () => {
    expect([...used].filter((name) => !listed.has(name)).sort()).toEqual([])
  })

  it('lists nothing the app has stopped using', () => {
    expect([...listed].filter((name) => !used.has(name)).sort()).toEqual([])
  })
})
