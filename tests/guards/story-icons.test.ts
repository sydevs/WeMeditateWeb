/**
 * The library's icon list shows the app's USAGE, not a catalogue: Lucide ships ~2,000 glyphs and
 * this app renders a dozen, so `components/storybook/icons.ts` lists what the app imports. That
 * list is the Foundations gallery and every `icon` control's choices.
 * ⚠ Stories and specs are deliberately excluded: counting a fixture's glyph would re-grow exactly
 * the rows this guard exists to keep out.
 */

import { describe, expect, it } from 'vitest'

import { ALL_ICONS } from '@/components/storybook/icons'

import { isStoryKit, readSource, sourceFiles } from './_source-scan'

const APP_FILES = sourceFiles([
  'components/**/*.{ts,tsx}',
  'layouts/**/*.{ts,tsx}',
  'pages/**/*.{ts,tsx}',
  'hooks/**/*.{ts,tsx}',
  'lib/**/*.{ts,tsx}',
]).filter((file) => !isStoryKit(file))

/** The icon names a file imports from lucide-react. */
function lucideImports(source: string): string[] {
  return [...source.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+'lucide-react'/g)]
    .flatMap((match) => match[1].split(','))
    .map((raw) => raw.replace(/\btype\b/, '').trim())
    .filter(Boolean)
}

describe('the library icon list matches what the app renders', () => {
  const used = new Set(APP_FILES.flatMap((file) => lucideImports(readSource(file))))

  // `SpinnerGlyph` is ours, so no file imports it from lucide-react.
  const listed = new Set(Object.keys(ALL_ICONS).filter((name) => name !== 'SpinnerGlyph'))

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
