# The component library (Storybook)

The components are previewed and documented in **[Storybook](https://storybook.js.org/)**, published
at `design.wemeditate.com`. People browse it; coding agents read it through Storybook's own command
line. Companion doc: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), the tokens and the component taxonomy.

```bash
pnpm storybook        # dev server (the workflow plugin's `dev-server.sh start library` picks the port)
pnpm storybook:build  # static build into build/ (also a CI gate: a broken story fails it)
pnpm exec storybook tools docs list --no-attach                    # what an agent reads: every component, one line each
pnpm exec storybook tools docs show --id atoms-button --no-attach  # one component: description, props, first stories
```

**Look a component up before you use it**, and never pass a setting its entry does not list.

## How it is wired

| Piece | What it does |
| --- | --- |
| `.storybook/main.ts` | The sidebar sections, each read from one folder. The Storybook version is pinned exactly, to `storybook.version` in claude-workflow's `loop-config.json`. |
| `.storybook/vite.config.ts` | Storybook's own Vite config: the `@/` alias, Tailwind, one React, and the read of every component's declared props. Without it Storybook would load the root config, and Vike with it. |
| `.storybook/preview.tsx` | The decorators (a page context and a surface around every example, and the one that keeps a controlled setting and its control in step), the surface backgrounds, and the Docs page. |
| `.storybook/prop-table.ts`, `prop-controls.ts` | The controls no story sets up: read from each component's props type and signature when the library is built. `prop-table.ts` is SahajAtlasWeb's file, copied. |
| `.storybook/static/` | The library's own `robots.txt` and `_headers`. ⚠ Never `public/`: the app's build ships that too. |
| `components/storybook/` | The few helpers a story file may need (`VariantGrid`, `MATRIX_SHEET`, `OVERLAY_STORY`, the sample songs), the Foundations pages, and the icon list. |

The library is not a Vike app and has no SahajCloud. The preview supplies a client-side page
context, so `ClientOnly` and `React.lazy` components draw, and every `useT()` reads the declared
English of [lib/i18n/schema.json](../lib/i18n/schema.json).

## The sidebar follows the folders

`Foundations`, `Atoms`, `Molecules`, `Organisms`. A component's place is where its file lives: **no
story file declares a `title`**. The form controls are listed together under `Atoms/Inputs`; their
folders stay in `atoms/form/`. A template has no stories: it is a page, and a page needs SahajCloud.

A `Proposals` section (`components/proposals/`) is read only when `STORYBOOK_PROPOSALS` is set, so a
mock-up never reaches the published sidebar or what agents read.

A page of prose is an `.mdx` file in `components/storybook/`, placed by its own `<Meta title>`:
`WhichComponent.mdx` is Foundations → Which component, and draws
[which-component.md](which-component.md), the table of which component does which job.

One component's story file never holds another component's stories.

## Writing a component's stories

The library's first job is to tell an agent what exists and how the site uses it. A story is one
named state of a component, and everything else is generated from the stories: the sidebar, the
Docs page (description, the first story with its settings, then every other story with its code)
and what `storybook tools docs show` returns (the first three stories as code; the rest by id).

**The rules are [component-rules.md](component-rules.md)**, shared with SahajAtlasWeb, which owns
that file. This section is how this repo's kit applies them.

One file beside the component, `<Name>.stories.tsx`:

1. **`Default`**, first — the component at its most common real use (a Button reading "Submit"),
   set in the meta's `args`. It is the adjustable example on the Docs page and the first snippet an
   agent copies. `export const Default: Story = {}`.
2. **Named states, most used first.** A state earns a story only when
   - the site really uses that configuration and an agent would need to reproduce it (Button:
     `IconOnly`, `Loading`, `Quiet`), or
   - the settings cannot reach it (an open listbox, a sent form, a failed read).

   **Never one story per value of a setting** (`Small`, `Medium`, `Large`): the settings table
   lists the values. Lead each with a JSDoc saying when the site is in that state; skip it when
   the name says it all.

3. **`Matrix`**, last, only where two settings truly cross into a look (colour by style on
   Button). Hand-written with `VariantGrid`, no settings, hidden from agents.

```tsx
import type { Meta, StoryObj } from '@storybook/react-vite'

import { Code, Play } from 'lucide-react'

import { Button } from '@/components/atoms/Button'
import { MATRIX_SHEET, VariantGrid } from '@/components/storybook'

const meta = {
  component: Button,
  args: { children: 'Submit', color: 'primary' },
} satisfies Meta<typeof Button>

export default meta

type Story = StoryObj<typeof meta>

/** A form's one main action. */
export const Default: Story = {}

/** A player's transport control: the glyph alone, in a circle. Its label is its name. */
export const IconOnly: Story = {
  args: { children: 'Play', icon: Play, iconOnly: true, radius: 'full' },
}

export const Matrix: Story = {
  tags: ['!manifest'],
  parameters: MATRIX_SHEET,
  render: () => <VariantGrid …>{…}</VariantGrid>,
}
```

Rules:

- **A state is `args` first.** Write `args` and let the component render; write a `render` only
  to compose (a player beside its playlist) or to hold state the settings cannot. An `args` story
  keeps its settings adjustable and gives an agent the shortest true snippet.
- **A state the settings cannot reach is scripted, not faked.** Give the story a `play` function
  that does what a visitor does (`storybook/test`: `userEvent`, `within`, `expect`, `fn`), and end
  it on an `expect` for what should now be on screen. Never add a prop to a component so a story
  can show a state. Query by role and name, the way a visitor finds a control; an overlay
  portals to the document body, so search `within(canvasElement.ownerDocument.body)` for it.
- **Import the component by its `@/` path**, never `./Button`: the import an agent is shown is the
  one the story file wrote. A story is exempt from the barrel rule
  ([components/AGENTS.md](../components/AGENTS.md)), so it names the component's own folder.
- **Every control on a story changes what is drawn, and shows the value it starts at.**
  - **A story names only what it changes.** Each control starts at the component's own default,
    read from its signature when the library is built, and an optional flag starts at off. Never
    repeat a default in `args`.
  - A story never passes a prop that draws nothing on the surface it shows. If its name promises
    something (`Loading`), that thing is on screen.
- **No `argTypes` in a story file.** Storybook picks each control from the TypeScript type, so a
  wrong control is fixed in the component's types: a prop the site only ever gives text is
  `string`, not `ReactNode`, and an optional prop is left out, never `| null`, which turns a text
  box or a list of choices into a JSON editor. A control neither that nor the shared code can fix
  takes `// eslint-disable-next-line no-restricted-syntax -- <why>` above its `argTypes`; no
  story has one today. These are set up once for every story, in `.storybook/prop-controls.ts`:
  - a control starts at the component's default;
  - `icon` is a list of the icons the site uses (`components/storybook/icons.ts`, which
    `tests/guards/story-icons.test.ts` holds to the app's own imports). A story writes
    `icon: Check`;
  - an optional `onClose` is an on/off switch. A story writes `onClose: fn()`;
  - an optional choice with no starting value offers `none`, which leaves it out;
  - a setting nobody can type has no control: content (`ReactNode`) unless the story gives it
    text, a DOM node, a `Date`, an `Error`, a record that holds a handler;
  - a required prop the story leaves out has no control: its `render` supplies it;
  - a unit spec's way into a state (`initial…`) has no control and no row.

  These apply to stories of a component declared in its own `<Name>.tsx` beside the story file,
  and read `<Name>Props` and `<Name>`'s signature there.

- **A controlled setting follows its component with no code in the story.** Where a story sets
  `value`, `checked` or `open`, the preview writes what the component reports back to that setting
  (`withBoundControls`, `.storybook/preview.tsx`). A setting named `default…` is read once, so
  changing it starts the story over.
- A story that draws parts and reads no setting turns its controls off:
  `parameters: { controls: { disable: true } }`.
- Attributes nobody can see (`className`, `id`, `name`, `autoComplete`, `aria-*`, `data-*`) have
  no control anywhere (`.storybook/preview.tsx`). A story still passes the ones real use needs.
- **A state a prop can reach is `args`, never a script.** `defaultOpen: true` opens a Popover; a
  `play` that clicks it open is a second story of the same thing.
- **Defaults live in the component's signature** (`size = 'md'`), where the Docs page reads
  them, and are passed on to the `tv()` recipe. Lint refuses a recipe's `defaultVariants`. No flag
  defaults to `true`. Never write `@default`.
- **`Matrix` writes `tags: ['!manifest']` out in full.** Storybook reads tags from the source
  text and follows neither a spread nor an import.
- **No frames, no headings, no wrappers.** Storybook centres an example. A component that fills
  its container (an input, a form, a player) sets `parameters: { frame: 'panel' }` on its meta,
  which draws it at a content column's width, since centring would shrink it to its content. A
  `Matrix` takes the whole canvas either way (`MATRIX_SHEET` sets `frame: 'canvas'`).
- **Every input has the same three stories**, `Default`, `Disabled` and `Invalid`. A choice input
  takes `options: ChoiceOption[]` (`components/atoms/props.ts`). A story that opens an overlay
  spreads `OVERLAY_STORY` into its `parameters`.
- **A link goes to a real site path** (`/meditations`). `Link` renders no `href` for a scheme it
  refuses.
- **Sample songs** are `sampleTracks` and `sampleFilters` from `@/components/storybook`, so every
  audio story plays the same ten.
- A story's copy is exempt from the no-literal lint: it is an example, not visitor copy.

### The writing a Docs page reads

The page and the agent entry are built from the component's own code, so the writing lives there.

- **The component's description is the JSDoc directly above its declaration** (`export function
  Button`), not above its props type, and never on the story file's default export. One to four
  sentences: what it is for, when to use it, and what to use instead when it is the wrong choice.
- **Every prop we declare has a one-line JSDoc: what it decides, in about a dozen words.**
  It never lists the prop's values or its default, which the control beside it already shows,
  and never says when to pick each value: that guidance goes once in the component's
  description. Add a second sentence only for a trap (`The label becomes its tooltip`).
  `className`, `children`, `disabled`, `value`, `id`, `name` and the `on…` handlers need none. A
  description that only repeats the name is refused ([code-comments](rules/code-comments.md)).
  Props that React or the DOM define are never ours to describe.
- **A story's leading JSDoc is its description** on the Docs page and in what an agent reads.
  Collapsing one is a silent docs regression, not a test failure.
- A `//` comment is invisible to the page. Internal notes stay `//`; what a user of the component
  needs moves into the JSDoc.

## The Docs page

A component's Docs page is Storybook's own layout (`.storybook/ComponentPage.tsx`): its name, its
description, `Default` with the settings table, then every other story with its code. Nothing is
written for it; the file exists only to keep `Default` from being listed a second time.

## Surfaces

A component never takes a theme. **Backgrounds** (Storybook's own menu) offers the two surfaces a
component can sit on, `Light surface` and `Dark surface`, and the preview sets the matching
`surface-light` or `surface-dark` around the example, so its tokens resolve as they do on the site
([design-system](rules/design-system.md)). With none chosen a component sits on the light surface.

## What an example fetches

The library reads no SahajCloud. Three things still come from another site, and none is committed:

- pictures, from `picsum.photos`, seeded (`/seed/<name>/<w>/<h>`) so each stays the same picture;
- the sample songs, from `soundhelix.com`;
- the sample video, from `files.vidstack.io`.

Never commit a screenshot or another site's picture.

## Checks

- `pnpm lint` runs the component rules ([eslint.components.js](../eslint.components.js), copied
  from SahajAtlasWeb) over the components and their stories: prop names and types, flags that
  default to off, the shared shapes, no `argTypes`, and the prop order, which `pnpm lint:fix` sorts.
- `pnpm storybook:build` fails on a story that does not compile. CI builds it on every push.
- `pnpm check:docs` reads the build's record of each component and refuses one, or a setting of
  ours, with no description. A `tv()` variant read through `VariantProps` carries none, so the
  props type declares it again with its JSDoc (`Button.tsx` shows the form). The same read refuses
  a `color` or `size` outside the shared sets, a component whose first story is not `Default`, and
  an input without `Default`, `Disabled` and `Invalid`.
- `pnpm check:usage` reads the TypeScript program and refuses a component nobody draws, a prop
  or a choice no app file passes, and a spec's `initial…` seam an app file passes. A shared prop
  (`components/atoms/props.ts`, and the looks `color` and `size`) is kept whole. A case judged
  legitimate is an `ALLOWED` entry with its reason, and a stale entry is refused.
- `Smoke (storybook)` in CI reads the deployed preview's `index.json` and its crawler refusal
  ([cloudflare-previews-ci.md](cloudflare-previews-ci.md)).
- `Foundations` draws the live tokens of `layouts/tailwind.css`, so it has nothing to regenerate.
