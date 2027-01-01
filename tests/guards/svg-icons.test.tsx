/**
 * A design icon imported as a component draws. Without `svgr()` the import is a URL string, which
 * type-checks as a component and throws only when it renders.
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect } from 'vitest'

import Close from '@/assets/icons/ui/close.svg?react'
import { Button } from '@/components/atoms/Button'
import { repoRoot } from './_source-scan'

describe('`*.svg?react`', () => {
  it('draws as an icon a Button takes', () => {
    expect(renderToStaticMarkup(<Button icon={Close}>x</Button>)).toMatch(
      /<svg[^>]*data-icon=""[^>]*><g?/,
    )
  })

  // This suite runs on `vitest.config.ts`, so it cannot see the other two fail.
  it.each(['vite.config.ts', '.storybook/vite.config.ts'])('has its plugin in %s', (file) => {
    expect(readFileSync(join(repoRoot, file), 'utf8')).toMatch(/^\s*(?:plugins:.*)?svgr\(\),/m)
  })
})
