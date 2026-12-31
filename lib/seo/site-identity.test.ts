import { describe, it, expect } from 'vitest'
import { join } from 'node:path'
import { APP_ICON, APP_ICON_SIZE, THEME_COLOR } from './site-identity'
import { colorOn } from '@/tests/_helpers/contrast'
import { pngSize } from '@/tests/_helpers/png'

describe('site-identity', () => {
  it('keeps the theme colour equal to the stylesheet it restates', () => {
    expect(THEME_COLOR).toBe(colorOn('light', 'teal'))
  })

  it("declares the icon asset's own pixels, so the manifest cannot lie", () => {
    expect(pngSize(join(import.meta.dirname, '../../public', APP_ICON))).toEqual({
      width: APP_ICON_SIZE,
      height: APP_ICON_SIZE,
    })
  })
})
