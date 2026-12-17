# Component Storybook with Ladle

This project uses [Ladle](https://ladle.dev/) — a lightweight, Vite-powered alternative to
Storybook — to develop and document components in isolation. It supports Component Story Format
(CSF), Tailwind CSS, React 19, and TypeScript.

Run `pnpm ladle` to start it at [http://localhost:61000/](http://localhost:61000/). Run
`pnpm ladle:build` to build a static copy into `build/`. The `workflow` plugin's
`dev-server.sh start library` gives each worktree a port of its own from 61000 up, and prints it.

Restart it after adding a story file, a component folder or a new story title: the running server
updates files it knows and does not see new ones, so the story answers "Story not found".

The setup and the story format stay in parity with
[SahajAtlasWeb](https://github.com/sydevs/SahajAtlasWeb)'s `STORYBOOK.md`: the same helper
components, the same story structure, the same section names. A difference exists only where our
stack needs one: this library is light-theme only, and a component is shown on a dark background
through `surface="dark"`.

**The component library is light-theme only.** [.ladle/config.mjs](../.ladle/config.mjs) sets
`theme.enabled: false` and `defaultState: 'light'` — the toolbar has no dark-mode toggle, and
nothing in this library needs one.

## Story utility components

[components/ladle/](../components/ladle/) holds the utility components every story must use, so
stories stay structurally consistent.

### StoryWrapper

The required outermost wrapper for every story. It applies `flex flex-col gap-8 p-2`.

```tsx
import { StoryWrapper, StorySection } from '@/components/ladle';

export const Default: Story = () => (
  <StoryWrapper>
    <StorySection title="Variants">{/* Content */}</StorySection>
  </StoryWrapper>
);
```

Do not add a custom wrapper `div` around it.

### StorySection

One component for every section: a title, an optional description, and an automatic divider.

| Prop | Type | Default | Effect |
| --- | --- | --- | --- |
| `title` | `string` (required) | — | Renders as `<h2>` for a section, `<p>` for a subsection |
| `description` | `string` | — | Text below the title |
| `surface` | `'light' \| 'dark'` | `'light'` | `dark` puts the children on `surface-dark`, so every component inside takes its dark colours — pass no `theme` to them |
| `background` | `'none' \| 'neutral' \| 'gradient'` | `'none'` | Section background style. A `dark` surface paints a `teal-900` ground at every setting, `none` included, because its tokens clear 4.5:1 on no lighter step |
| `variant` | `'section' \| 'subsection' \| 'scrollable'` | `'section'` | `subsection` drops the divider and uses a smaller title. `scrollable` fixes the height at 600px with `overflow-y-auto` |
| `inContext` | `boolean` | `false` | Adds an "In Context – " title prefix and a bold top border, for an Examples section |

Always keep the title and description in light colors (`gray-900`/`gray-700`), even inside
a `surface="dark"` section. They render on the light page background, not inside the dark content
area.

Use `variant="subsection"` to group related content inside one major section, one level only.

```tsx
<StorySection title="Variants">
  <StorySection title="Minimal" variant="subsection">{/* Required props only */}</StorySection>
  <StorySection title="Maximal" variant="subsection">{/* All optional props */}</StorySection>
</StorySection>
```

For a side-by-side layout, put the subsections in a `flex flex-wrap gap-8` container.

**Explain a section in its `description`**, never in a paragraph inside it: what the prop does, and
what to press or look for. Name a prop in backticks, as in the code.

### Sample songs

`sampleTracks` and `sampleFilters` come from the same barrel. Every audio story plays them, so none
declares its own.

### StoryGrid

Renders a table-style matrix for a multi-dimensional set of variants (for example, color ×
state).

```tsx
import { StoryGrid, StoryGridHeader, StoryGridHeaderRow, StoryGridHeaderCell,
         StoryGridBody, StoryGridRow, StoryGridCell } from '@/components/ladle';

<StoryGrid>
  <StoryGridHeader>
    <StoryGridHeaderRow>
      <StoryGridHeaderCell />
      <StoryGridHeaderCell>Column 1</StoryGridHeaderCell>
    </StoryGridHeaderRow>
  </StoryGridHeader>
  <StoryGridBody>
    <StoryGridRow>
      <StoryGridCell isLabel>Row Label</StoryGridCell>
      <StoryGridCell>{/* Component */}</StoryGridCell>
    </StoryGridRow>
  </StoryGridBody>
</StoryGrid>
```

`StoryGridHeaderCell` takes `colSpan` and `size` (`'primary' | 'secondary'`).
`StoryGridCell` takes `isLabel`. Below 640px, the grid drops its header and stacks each row
vertically with a bold label, so it stays readable with no horizontal scroll. At 640px and above
it renders as a normal table.

## Writing a story

Name the file `ComponentName.stories.tsx`, alongside the component.

```tsx
import type { Story, StoryDefault } from '@ladle/react'

import { StoryWrapper, StorySection } from '@/components/ladle'

import { ComponentName } from './ComponentName'

export default {
  title: 'Atoms',
} satisfies StoryDefault

/** ComponentName — what the component is, in a sentence. */
export const Default: Story = () => (
  <StoryWrapper>
    <StorySection description="What to look for." title="Variants">
      {/* Content */}
    </StorySection>

    <div />
  </StoryWrapper>
)

Default.storyName = 'Component Name'
```

**Conventions**:
- **Imports** go in this order, with a blank line between: types, packages, the story helpers, the
  component itself, then everything else by `@/` alias.
- **`title`** is the atomic level — `'Atoms'`, `'Molecules'` or `'Organisms'` — with at most one
  group for a closely related family, as `'Atoms / Inputs'` holds the form controls.
- **`Default.storyName`** is the component's name in words (`'Skip Link'`), unique within its title:
  Ladle keys a story by the two together.
- **The trailing `<div />`** sits below the last section's divider, so every story ends the same way.

**Placeholder content**:
- Use a seeded [picsum.photos](https://picsum.photos) URL for a placeholder image —
  `https://picsum.photos/seed/{name}/{width}/{height}` — so the image stays the same across
  reloads. A bare `picsum.photos/{width}/{height}` URL changes on every reload. Do not use one.
- Give an interactive element a hash `href` (`href="#"`), never a real URL — a real URL navigates
  away from the story.
- Write realistic text ("Start your day with clarity and peace…"), not lorem ipsum or a generic
  placeholder sentence.

## Standard section order

Variants → Sizes → Colors → Shapes → component-specific sections → States → Widths → Padding →
**Examples** (`inContext`)

Skip any that does not apply. Use these names, not a synonym ("Styles", "Types", "Use Cases").
`Default` names the first section of a component with no variants. Titles are in sentence case.

- **An atom** with two props to compare uses `StoryGrid`.
- **A molecule or an organism** uses a section per variant, with `Minimal` (required props only) and
  `Maximal` (all optional props) subsections, and no grid.

**One consolidated `Default` story per file**, at every level. Document a component through
sections, not through Ladle `args` or a second export.

## Reference examples

| Component | Pattern |
| --- | --- |
| [Button](../components/atoms/Button/Button.stories.tsx) | Two-axis grids (color × variant), then one section per prop |
| [FormField](../components/molecules/FormField/FormField.stories.tsx) | `Minimal` and `Maximal`, then one section per concern |
| [ErrorFallback](../components/molecules/ErrorFallback/ErrorFallback.stories.tsx) | A subsection per case, each with its own description |

## Configuration

[.ladle/config.mjs](../.ladle/config.mjs) sets the story glob, port 61000, the title, the sidebar order
(atoms, molecules, organisms), and turns off the toolbar's theme, source, about and right-to-left
buttons. [.ladle/vite.config.ts](../.ladle/vite.config.ts) adds the Tailwind
Vite plugin, so Tailwind classes resolve inside Ladle the same way they do in the app.

It also adds `ladle-crawler-refusal`, which copies `.ladle/static/robots.txt` and
`.ladle/static/_headers` into the build output so the published library refuses search engines —
see [docs/cloudflare-previews-ci.md](cloudflare-previews-ci.md).

## Toolbar features

Hot module replacement applies instantly to a component or story edit. The toolbar also offers a
mobile-width preview and a viewport-width slider.

## Troubleshooting

- **A story does not appear**: check the file matches `*.stories.{ts,tsx}`, uses a named export,
  and sits under `components/`.
- **Tailwind classes do not apply**: check `.ladle/vite.config.ts` includes the Tailwind
  plugin, and that the class name is a real Tailwind utility.
- **Port 61000 is in use**: change `port` in `.ladle/config.mjs`.

## Learn more

- [Ladle Documentation](https://ladle.dev/docs)
- [Component Story Format (CSF)](https://ladle.dev/docs/stories)
- [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)
