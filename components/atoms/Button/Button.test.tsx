import type { ReactElement } from 'react'
import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Play } from 'lucide-react'
import { Button } from './Button'
import { openTag } from '@/tests/_helpers/markup'

const VARIANTS = ['solid', 'flat', 'bordered', 'floating', 'ghost', 'link'] as const
const COLORS = ['primary', 'coral', 'neutral'] as const
const SIZES = ['sm', 'md', 'lg'] as const

const classes = (button: ReactElement) => {
  const [, list = ''] =
    openTag(renderToStaticMarkup(button), 'button').match(/class="([^"]*)"/) ?? []

  return list.split(' ')
}

describe('Button element', () => {
  it('is a plain button by default, so it never submits a form by accident', () => {
    expect(openTag(renderToStaticMarkup(<Button>Go</Button>), 'button')).toContain('type="button"')
  })
})

describe('Button size', () => {
  it('is the one a caller asks for, in every look but `link`', () => {
    const HEIGHT = { sm: 'h-8', md: 'h-10', lg: 'h-14' }

    for (const variant of VARIANTS.filter((each) => each !== 'link')) {
      for (const size of SIZES) {
        expect(
          classes(
            <Button size={size} variant={variant}>
              Go
            </Button>,
          ),
          `${variant} ${size}`,
        ).toContain(HEIGHT[size])
      }
    }
  })
})

// Geometry needs a browser, so these pin the classes that draw it.
describe('Button touch target (44x44 minimum)', () => {
  it.each(SIZES)('gives the %s button a 44px hit area', (size) => {
    expect(classes(<Button size={size}>Go</Button>)).toContain('touch-target-overlay')
  })

  it('draws a short labelled button at 44px on a touch screen', () => {
    expect(classes(<Button size="sm">Go</Button>)).toContain('pointer-coarse:h-11')
    expect(classes(<Button size="md">Go</Button>)).toContain('pointer-coarse:h-11')
  })

  // The meditation player's controls are laid out around the drawn square.
  it('keeps an icon-only button square at its own size on a touch screen', () => {
    const icon = classes(
      <Button iconOnly icon={Play} size="md">
        Play
      </Button>,
    )

    expect(icon).toEqual(expect.arrayContaining(['h-10', 'w-10', 'pointer-coarse:h-10', 'px-0']))
    expect(icon).not.toContain('pointer-coarse:h-11')
    expect(icon).not.toContain('px-inset-control')
  })
})

describe('Button classes', () => {
  it('lets a caller replace a class of its own', () => {
    const floating = classes(
      <Button className="border-0 shadow-card" variant="floating">
        Go
      </Button>,
    )

    expect(floating).toContain('shadow-card')
    expect(floating).not.toContain('shadow-tile')
    expect(floating).not.toContain('border')
  })

  // Every per-variant ring colour this atom shipped sat under the 3:1 of WCAG
  // 2.1 SC 1.4.11 (#133).
  it('draws `focus-ring` and no ring colour, and never sets a surface', () => {
    for (const variant of VARIANTS) {
      for (const color of COLORS) {
        const list = classes(
          <Button color={color} variant={variant}>
            Go
          </Button>,
        )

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
          classes(
            <Button color={color} variant={variant}>
              Go
            </Button>,
          )
            // A see-through tint, so it suits any surface.
            .filter((name) => name !== 'aria-pressed:bg-teal-tint-20')
            .filter((name) => /(?:text|border|bg)-(?:white|grey|teal|coral)/.test(name)),
        ).toEqual([])
      }
    }
  })
})

describe('Button icon', () => {
  it('draws the glyph before the label, hidden from a screen reader', () => {
    const html = renderToStaticMarkup(<Button icon={Play}>Listen</Button>)

    expect(openTag(html, 'svg')).toContain('data-icon=""')
    expect(openTag(html, 'svg')).toContain('aria-hidden="true"')
    expect(html.indexOf('<svg')).toBeLessThan(html.indexOf('Listen'))
  })

  // The design's two actions end in their glyph. The order is CSS alone, so the markup is the same.
  it('draws the glyph after the label of a floating or a link button', () => {
    for (const variant of VARIANTS) {
      const trailing = classes(
        <Button icon={Play} variant={variant}>
          Listen
        </Button>,
      ).includes('icon:order-last')

      expect(trailing, variant).toBe(variant === 'floating' || variant === 'link')
    }
  })

  // One string is the hint a sighted visitor reads and the name a screen reader speaks.
  it('names an icon-only button by the label it does not draw', () => {
    const html = renderToStaticMarkup(
      <Button iconOnly icon={Play}>
        Play
      </Button>,
    )

    expect(openTag(html, 'button')).toContain('aria-label="Play"')
    expect(html).not.toContain('>Play<')
  })
})

describe('Button loading', () => {
  it('disables the button, says it is busy, and keeps the label', () => {
    const html = renderToStaticMarkup(<Button loading>Send</Button>)

    expect(openTag(html, 'button')).toContain('aria-busy="true"')
    expect(openTag(html, 'button')).toContain('disabled=""')
    expect(html).toContain('animate-spin')
    expect(html).toContain('Send')
  })

  it('takes the place of the icon, alone or beside a label', () => {
    const only = renderToStaticMarkup(
      <Button iconOnly loading icon={Play}>
        Play
      </Button>,
    )
    const labelled = renderToStaticMarkup(
      <Button loading icon={Play}>
        Listen
      </Button>,
    )

    for (const html of [only, labelled]) {
      expect(html).toContain('animate-spin')
      expect(html).not.toContain('<svg')
    }
  })

  // The recipe sizes whichever of the two is drawn, so the label does not move when loading starts.
  it('draws the spinner at the size of the icon it replaces', () => {
    for (const size of SIZES) {
      const idle = classes(
        <Button icon={Play} size={size}>
          Listen
        </Button>,
      )
      const busy = classes(
        <Button loading icon={Play} size={size}>
          Listen
        </Button>,
      )

      expect(idle.filter((name) => name.startsWith('icon:text-'))).toHaveLength(1)
      expect(busy).toEqual(idle)
    }
  })
})
