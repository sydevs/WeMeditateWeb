import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ReactNode } from 'react'

import { Glyph } from '@/components/atoms/Icons'
import type { IconType } from '@/components/atoms/props'
import { ALL_ICONS } from '@/components/storybook/icons'
import tokens from '@/layouts/tokens.json'

/**
 * The design system every component is built from: its colours, type, spacing and icons, each with
 * the design's own note on what it is for. The names and notes come from `layouts/tokens.json`, and
 * a colour is drawn from the live stylesheet, so it includes what the site changes.
 */
const meta = {
  tags: ['!autodocs', '!manifest'],
  parameters: { layout: 'padded', frame: 'canvas', controls: { disable: true } },
} satisfies Meta

export default meta

type Story = StoryObj<typeof meta>

const ROLE = /^(text|surface|border)-/

/** The class a colour is written as: a role is its own name, and a surface is a background. */
const colourClass = (name: string) =>
  name.startsWith('surface-') ? `bg-${name}` : ROLE.test(name) ? name : `bg-${name}, text-${name}`

function Row({ name, note, children }: { name: string; note: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[5rem_16rem_minmax(0,1fr)]">
      {children}
      <span className="font-mono text-caption">{name}</span>
      <span className="col-span-2 text-small text-soft sm:col-span-1">{note}</span>
    </li>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-gap-sections">
      <h2 className="mb-gap-blocks text-headline-m text-strong">{title}</h2>
      <ul className="flex flex-col gap-items" role="list">
        {children}
      </ul>
    </section>
  )
}

/** Pick a colour by its job first, and by its own name only where no job fits. */
export const Colours: Story = {
  render: () => (
    <>
      {[
        { title: 'By job', colours: tokens.color.tokens.filter(({ name }) => ROLE.test(name)) },
        { title: 'By name', colours: tokens.color.tokens.filter(({ name }) => !ROLE.test(name)) },
      ].map(({ title, colours }) => (
        <Section key={title} title={title}>
          {colours.map(({ name, usage }) => (
            <Row key={name} name={colourClass(name)} note={usage}>
              <span
                className="size-10 rounded-card border border-control"
                style={{ backgroundColor: `var(--${name})` }}
              />
            </Row>
          ))}
        </Section>
      ))}
    </>
  ),
}

const ON_SURFACE = [
  ['text-strong', 'text-strong', 'A heading'],
  ['text-soft', 'text-soft', 'Standard text'],
  ['text-brand', 'text-brand', 'A link, a selected state'],
  ['text-error', 'text-error', 'An error message'],
  ['border-control', 'border border-control px-2', 'A field, an outlined button'],
  ['bg-surface-soft', 'bg-surface-soft px-2', 'A panel, a hovered button'],
] as const

/**
 * The colours that depend on what an element sits on. A component names the job, and the nearest
 * surface decides the colour, so nothing takes a `theme` prop. The dark side is the site's own:
 * the design has a light theme only.
 */
export const Surfaces: Story = {
  render: () => (
    <div className="grid gap-4 sm:grid-cols-2">
      {(['surface-light bg-white', 'surface-dark bg-teal'] as const).map((surface) => (
        <dl
          key={surface}
          className={`${surface} flex flex-col gap-items rounded-card p-6 text-strong`}
        >
          {ON_SURFACE.map(([name, classes, use]) => (
            <div key={name} className="flex items-center justify-between gap-3">
              <dt className={`text-body ${classes}`}>{use}</dt>
              <dd className="font-mono text-caption text-strong">{name}</dd>
            </div>
          ))}
        </dl>
      ))}
    </div>
  ),
}

/** Raleway, in one class per style. Below 1024px a title uses its phone size: `text-display-m lg:text-display-xl`. */
export const Type: Story = {
  render: () => (
    <>
      {tokens.type.groups.map((group) => (
        <section key={group.name} className="mb-gap-sections">
          <h2 className="mb-gap-items text-overline text-soft">{group.name}</h2>
          <dl className="flex flex-col gap-blocks">
            {group.styles.map(({ name, usage, ...style }) => (
              <div key={name}>
                <dt
                  className="text-strong"
                  style={{
                    fontSize: style.fontSize,
                    fontWeight: style.fontWeight,
                    lineHeight: style.lineHeight,
                    letterSpacing: style.letterSpacing,
                    fontStyle: 'fontStyle' in style ? style.fontStyle : undefined,
                    textTransform: name.startsWith('overline') ? 'uppercase' : undefined,
                  }}
                >
                  Meditate with us 12:45
                </dt>
                <dd className="mt-1 text-small text-soft">
                  <span className="font-mono text-caption text-strong">text-{name}</span> {usage}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </>
  ),
}

/** `gap-items` is its own class; anywhere else the name follows the property, as in `mt-gap-sections`. A plain step is Tailwind's: `space-16` is `p-4`. */
export const SpacingAndShape: Story = {
  name: 'Spacing and shape',
  render: () => (
    <>
      <Section title="Spacing">
        {tokens.spacing.tokens.map(({ name, usage }) => (
          <Row key={name} name={name} note={usage}>
            <span className="h-4 bg-teal-tint-70" style={{ width: `var(--${name})` }} />
          </Row>
        ))}
      </Section>
      <Section title="Corners">
        {tokens.radius.tokens.map(({ name, usage }) => (
          <Row key={name} name={name.replace('radius', 'rounded')} note={usage}>
            <span
              className="h-10 w-16 border border-control bg-surface-soft"
              style={{ borderRadius: `var(--${name})` }}
            />
          </Row>
        ))}
      </Section>
      <Section title="Shadows">
        {tokens.shadow.tokens.map(({ name, usage }) => (
          <Row key={name} name={name} note={usage}>
            <span
              className="h-10 w-16 rounded-card bg-surface-main"
              style={{ boxShadow: `var(--${name})` }}
            />
          </Row>
        ))}
      </Section>
    </>
  ),
}

const DESIGN_ICONS = Object.entries(
  import.meta.glob<IconType>('@/assets/icons/*/*.svg', {
    query: '?react',
    import: 'default',
    eager: true,
  }),
).map(([path, icon]) => {
  const [group, file] = path.split('/').slice(-2)

  return { group, name: file.replace('.svg', ''), icon }
})

/**
 * The design's own icons, by the file a component imports:
 * `import Close from '@/assets/icons/ui/close.svg?react'`. Each group's `README.md` says what every
 * icon is for. The components still draw Lucide's, listed last, until the design settles on a set.
 */
export const Icons: Story = {
  render: () => (
    <>
      {[
        ...Object.entries(Object.groupBy(DESIGN_ICONS, ({ group }) => group)).map(
          ([title, icons = []]) => ({ title, icons }),
        ),
        {
          title: 'lucide-react',
          icons: Object.entries(ALL_ICONS).map(([name, icon]) => ({ name, icon })),
        },
      ].map(({ title, icons }) => (
        <section key={title} className="mb-gap-sections">
          <h2 className="mb-gap-items text-overline text-soft">{title}</h2>
          <ul className="grid grid-cols-2 gap-paragraphs text-small sm:grid-cols-4" role="list">
            {icons.map(({ name, icon }) => (
              <li key={name} className="flex min-w-0 items-center gap-items">
                <Glyph className="text-[1.5rem] text-strong" icon={icon} />
                <span className="min-w-0 wrap-anywhere">{name}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  ),
}
