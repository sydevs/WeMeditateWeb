import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Button, type ButtonProps } from './Button'
import { openTag } from '@/tests/_helpers/markup'

const VARIANTS = ['solid', 'flat', 'bordered', 'floating', 'ghost', 'link'] as const
const COLORS = ['primary', 'secondary', 'neutral'] as const
const SIZES = ['sm', 'md', 'lg'] as const

const classes = (props: ButtonProps, tag = 'button') => {
  const [, list = ''] =
    openTag(renderToStaticMarkup(<Button {...props}>Go</Button>), tag).match(/class="([^"]*)"/) ??
    []

  return list.split(' ')
}

describe('Button element', () => {
  it('is a plain button by default, so it never submits a form by accident', () => {
    expect(openTag(renderToStaticMarkup(<Button>Go</Button>), 'button')).toContain('type="button"')
  })

  it('is a Link once it has an href', () => {
    const html = renderToStaticMarkup(<Button href="/about">Go</Button>)

    expect(html).toContain('href="/about"')
    expect(html).not.toContain('<button')
  })
})

// Geometry needs a browser, so these pin the classes that draw it.
describe('Button touch target (44x44 minimum)', () => {
  it.each(SIZES)('gives the %s button a 44px hit area, in both forms', (size) => {
    expect(classes({ size })).toContain('touch-target-overlay')
    expect(classes({ href: '/about', size }, 'a')).toContain('touch-target-overlay')
  })

  it('draws a short labelled button at 44px on a touch screen', () => {
    expect(classes({ size: 'sm' })).toContain('pointer-coarse:h-11')
    expect(classes({ size: 'md' })).toContain('pointer-coarse:h-11')
  })

  // The meditation player's controls are laid out around the drawn square.
  it('keeps an icon-only button square at its own size on a touch screen', () => {
    const icon = classes({ 'aria-label': 'Play', isIconOnly: true, size: 'md' })

    expect(icon).toEqual(expect.arrayContaining(['h-10', 'w-10', 'pointer-coarse:h-10', 'px-0']))
    expect(icon).not.toContain('pointer-coarse:h-11')
    expect(icon).not.toContain('px-4')
  })
})

describe('Button classes', () => {
  it('lets a caller replace a class of its own', () => {
    const floating = classes({ className: 'border-0 shadow-2xl', variant: 'floating' })

    expect(floating).toContain('shadow-2xl')
    expect(floating).not.toContain('shadow-lg')
    expect(floating).not.toContain('border')
  })

  // Every per-variant ring colour this atom shipped sat under the 3:1 of WCAG
  // 2.1 SC 1.4.11 (#133).
  it('draws `focus-ring` and no ring colour, and never sets a surface', () => {
    for (const variant of VARIANTS) {
      for (const color of COLORS) {
        const list = classes({ color, variant })

        expect(list).toContain('focus-ring')
        expect(list.filter((name) => /^(?:ring-|surface-)/.test(name))).toEqual([])
      }
    }
  })

  // A scale step here would pin these to one surface.
  it('colours bordered, ghost and link from surface tokens only', () => {
    for (const variant of ['bordered', 'ghost', 'link'] as const) {
      for (const color of COLORS) {
        expect(
          classes({ color, variant }).filter((name) =>
            /(?:text|border|bg)-(?:white|gray|teal|coral)/.test(name),
          ),
        ).toEqual([])
      }
    }
  })
})

describe('Button isLoading', () => {
  it('disables the button, says it is busy, and keeps the label', () => {
    const html = renderToStaticMarkup(<Button isLoading>Send</Button>)

    expect(openTag(html, 'button')).toContain('aria-busy="true"')
    expect(openTag(html, 'button')).toContain('disabled=""')
    expect(html).toContain('animate-spin')
    expect(html).toContain('Send')
  })

  it('replaces the glyph of an icon-only button', () => {
    const html = renderToStaticMarkup(
      <Button isIconOnly isLoading aria-label="Play">
        <svg />
      </Button>,
    )

    expect(html).toContain('animate-spin')
    expect(html).not.toContain('<svg')
  })
})
