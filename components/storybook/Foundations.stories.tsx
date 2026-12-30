import type { Meta, StoryObj } from '@storybook/react-vite'

import { Glyph } from '@/components/atoms/Icons'
import { ALL_ICONS } from '@/components/storybook/icons'

/**
 * The colours, type and icons every component is built from. Each page draws the live tokens of
 * `layouts/tailwind.css`, so it shows what the site paints and cannot fall behind the sheet.
 */
const meta = {
  tags: ['!autodocs', '!manifest'],
  parameters: { layout: 'padded', frame: 'canvas', controls: { disable: true } },
} satisfies Meta

export default meta

type Story = StoryObj<typeof meta>

const STEPS = [50, 100, 200, 300, 500, 600, 700, 800, 900]

const RAMPS = {
  teal: [50, 100, 200, 300, 600, 700, 800, 900],
  coral: [100, 300, 600, 800],
  gray: [100, 200, 300, 500, 700, 800],
}

const SEMANTIC = ['error', 'error-dark', 'error-tint'] as const

const swatch = 'size-10 rounded-lg border border-gray-300'

/** Each palette holds only the steps something draws. A filled control sits at `600`, and a dark ground is always a `900`. */
export const Colours: Story = {
  render: () => (
    <div className="flex flex-col gap-8 text-xs">
      <table className="border-separate border-spacing-1">
        <thead>
          <tr>
            <td />
            {STEPS.map((step) => (
              <th key={step} className="font-normal text-fg-muted">
                {step}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Object.entries(RAMPS).map(([ramp, steps]) => (
            <tr key={ramp}>
              <th className="pr-3 text-left font-semibold">{ramp}</th>
              {STEPS.map((step) => (
                <td key={step}>
                  {steps.includes(step) && (
                    <div
                      className={swatch}
                      style={{ backgroundColor: `var(--color-${ramp}-${step})` }}
                    />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="flex flex-wrap gap-6">
        {SEMANTIC.map((name) => (
          <div key={name} className="flex items-center gap-2">
            <dd className={swatch} style={{ backgroundColor: `var(--color-${name})` }} />
            <dt>{name}</dt>
          </div>
        ))}
      </dl>
    </div>
  ),
}

const TOKENS = [
  ['text-fg', 'bg-fg', 'Body text'],
  ['text-fg-muted', 'bg-fg-muted', 'Secondary text'],
  ['text-primary', 'bg-primary', 'A link, an outline control'],
  ['text-primary-strong', 'bg-primary-strong', 'The same, hovered'],
  ['text-secondary', 'bg-secondary', 'An accent link or control'],
  ['text-secondary-strong', 'bg-secondary-strong', 'The same, hovered'],
  ['border-line', 'bg-line', 'A border'],
  ['bg-tint', 'bg-tint', 'A hover fill'],
  ['bg-highlight', 'bg-highlight', 'A selected fill'],
] as const

/**
 * The colours that depend on what an element sits on. A component names the token, and the
 * nearest surface decides the colour, so nothing takes a `theme` prop.
 */
export const Surfaces: Story = {
  render: () => (
    <div className="grid gap-4 sm:grid-cols-2">
      {(['surface-light bg-white', 'surface-dark bg-teal-900'] as const).map((surface) => (
        <dl key={surface} className={`${surface} flex flex-col gap-2 rounded-lg p-4 text-fg`}>
          {TOKENS.map(([token, fill, use]) => (
            <div key={token} className="flex items-center gap-3 text-sm">
              <dd className={`size-6 shrink-0 rounded border border-line ${fill}`} />
              <dt className="font-mono text-xs">{token}</dt>
              <dd className="text-fg-muted">{use}</dd>
            </div>
          ))}
        </dl>
      ))}
    </div>
  ),
}

const SIZES = ['text-3xl', 'text-2xl', 'text-xl', 'text-lg', 'text-base', 'text-sm', 'text-xs']

const WEIGHTS = ['font-light', 'font-normal', 'font-medium', 'font-semibold', 'font-bold']

/** Raleway for words, at five weights, and Futura Book for the digits of a clock. */
export const Type: Story = {
  render: () => (
    <div className="flex flex-col gap-8">
      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-3">
        {SIZES.map((size) => (
          <div key={size} className="contents">
            <dt className="font-mono text-xs text-fg-muted">{size}</dt>
            <dd className={size}>Meditate with us</dd>
          </div>
        ))}
      </dl>

      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-3">
        {WEIGHTS.map((weight) => (
          <div key={weight} className="contents">
            <dt className="font-mono text-xs text-fg-muted">{weight}</dt>
            <dd className={`text-lg ${weight}`}>Meditate with us</dd>
          </div>
        ))}
        <dt className="font-mono text-xs text-fg-muted">font-number</dt>
        <dd className="font-number text-lg">12:45 / 20:00</dd>
      </dl>
    </div>
  ),
}

/**
 * The icons the site draws, by the name a component imports from `lucide-react`. An atom draws
 * the one it is given at 1em, so a glyph is sized by font size.
 */
export const Icons: Story = {
  render: () => (
    <ul className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4" role="list">
      {Object.entries(ALL_ICONS).map(([name, Icon]) => (
        <li key={name} className="flex items-center gap-3">
          <Glyph className="text-2xl" icon={Icon} />
          {name}
        </li>
      ))}
    </ul>
  ),
}
