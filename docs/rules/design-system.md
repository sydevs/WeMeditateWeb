---
paths:
  - "components/**"
  - "layouts/**"
  - "pages/**"
---

# Design System

**The site's design was removed ahead of a redesign** (sydevs/WeMeditateWeb#404). Pages, the menu
and the footer are unstyled semantic HTML by decision, so do not style them; the rules below hold
for the surviving components and for whatever the redesign adds.

This project uses the Atomic Design methodology, mobile-first and to WCAG 2.1 AA.
[DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md) holds the token values, the atomic hierarchy, the
breakpoints, the accessibility rules and the motion convention; read it before you create or
classify a component, and [STORYBOOK.md](../STORYBOOK.md) before you write a story.
[components/atoms/README.md](../../components/atoms/README.md) indexes the atoms. **All four
levels keep their `index.ts` barrel**, so the redesign has the structure to export into — do not
delete one for having no importer today (#412).

Two rules a check holds: a component's first render must be visible
(`tests/guards/ssr-visibility.test.ts`), and a hand-rolled `<img>` spells `loading`, because
omitting it preloads the image — `local/img-loading`
([eslint-rules/index.js](../../eslint-rules/index.js)) fails `pnpm lint` on a bare one, stories
excepted. The hero rule and the `<picture>` carve-out are in the Performance section of
[DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md).

**The keyboard walk-through**: [accessibility-walkthrough.md](../accessibility-walkthrough.md) is
the script a person runs for the two things no automatic check can answer — a hit area and a focus
outline, both needing a drawn page. CI's axe gate
([tests/a11y/page-types.test.tsx](../../tests/a11y/page-types.test.tsx)) blocks a change on
anything else.

## Two component shapes `pnpm lint` rejects

`@eslint-react` reports both as errors, and neither message names the fix.

- **A hook must not sit below an early return.** A layout guarding on missing SahajCloud settings
  splits in two: the export holds the guard, an inner component holds every hook, and the guard
  passes what it read down as props (`LayoutChrome`, `LayoutMap`).
- **A function that returns a component counts as building one during render**, however far
  outside the component it is declared. Pick from a fixed set with a module-scope lookup table
  indexed by a prop; a `Map` does not satisfy the rule, because `.get()` is read as the
  call. Guard the index with `Object.hasOwn`, or `toString` resolves to a prototype method.

## A ref is an ordinary prop — never `forwardRef`

React 19 passes `ref` through `props`, so a component that takes one destructures it beside the
rest and sets no `displayName`. The four form atoms are the worked examples.
`ComponentProps<'input'>` already types it; a component over a different element declares
`ref?: Ref<HTMLDivElement>` itself. [eslint.config.js](../../eslint.config.js) makes
`no-forward-ref` and its neighbours errors, so `pnpm lint` stops a new one (#250).

Three of them — `no-array-index-key`, `set-state-in-effect`, `exhaustive-deps` — are judgements
rather than renames, and every site here has had the call made once. A new one either changes the
code or carries an `eslint-disable-next-line` saying why the rule is wrong there — at the site,
never in a `files` block, which states one reason over every site in the file, the next one
included, whose reason will differ.

**A ref that stops being *wired* is not always reported.** `pnpm lint` fails only for a `ref`
destructured and never used, and a `ref` left out of the destructure still reaches the element
through `{...props}`. `tests/guards/form-atom-refs.test.tsx` makes it a failing test for the four
atoms instead, reading the wiring from the source because a ref never attaches under
`renderToStaticMarkup`.

## The 44×44 touch target has two utilities — do not hand-roll a third

`Button` already guarantees the minimum. A bare `<button>` picks one of the two utilities in
[layouts/tailwind.css](../../layouts/tailwind.css), never a hand-written `min-h-11` or `::before`
stack:

| Utility | Use it when |
| --- | --- |
| `touch-target` | The layout can absorb a bigger box. **Reach for this first.** |
| `touch-target-overlay` | The drawn size *is* the design — a 16px cross, a media button in a row sized around it. The box stays; a centred `::before` takes the clicks. |

Two overlays closer than 44px apart overlap, and the later sibling wins the shared strip, so an
overlay leaves a **spacing** requirement on the row around it. That is why growing the box comes
first: a carousel's dots once sat on 16px centres, so tapping the dot you could see selected the
*next* slide (#135). Give a grown control its own line rather than let a cell drop below the
minimum.

**An overlay hangs outside its box by design, so the hazard is a clipping edge, not a short box.**
What breaks the `::before` is an edge that cuts it off: the viewport, for a bar pinned at `top-0`,
or an `overflow` ancestor. Grow the box there — the header's compact bar measured 44×**31**
reachable while both its class lists read `touch-target-overlay` (#202). A class list is not a hit
area; measure one with `document.elementFromPoint`.

`touch-target` also sets a `min-width`, which on a flex item — and only there — floors the
shrink at 44px instead of at the content.

There is no documented exception to the 44px minimum. Measure the row first.

## A faded control keeps or drops its tab stop deliberately

`opacity-0 pointer-events-none` takes an element out of the pointer flow but **not** out of the
tab order, so a focusable child keeps a stop a keyboard lands on and nobody can see (WCAG 2.1 SC
2.4.7). Which fix is right turns on one question: can the action still be taken?

| The action | Do |
| --- | --- |
| **Available**, and the fade is only chrome | Restore both properties on `focus-within:`, so the stop becomes visible when focus arrives |
| **Unavailable**, so there is nothing to reach | Drop the stop and the a11y tree together: `tabIndex={-1}` and `aria-hidden` on the element that fades |

Both are in use: `MeditationPlayer`'s play/pause reveals on focus, because `invisible` would
leave a keyboard no way to pause (#278); a carousel arrow is the other case, withdrawing because
it hides where pressing it would do nothing. `tests/guards/faded-controls.test.ts` holds the choice,
reading the class list from source because jsdom computes no CSS.

## Route changes are already announced — do not add a second announcer

Vike Client Routing swaps the page under `<main>` while the chrome stays, so nothing resets focus
and nothing speaks the new `document.title` — WCAG 2.1 4.1.3 (Status Messages, AA). Issue #70
closes it centrally, in `lib/a11y/route-announcer.ts` and the polite live region
`layouts/LayoutRoot.tsx` mounts in the root layout, so a bare embed route gets it too.

Three things not to undo:

- **`tabIndex={-1}` on `<main>` is load-bearing**, though it looks like dead markup: it makes the
  element focusable by script without adding it to the tab order, and removing it silently stops
  focus management.
- **Mount the announcer once, and leave it empty in the DOM.** A live region announces only
  content inserted after a screen reader starts watching it, so one mounted with its own text
  says nothing.
- **A back/forward navigation announces, but must not move focus.** The browser restores the
  previous scroll position, and focusing `<main>` would scroll to the top.

A component announcing something of its own — a form result, a loading state — uses its own live
region (`FormBuilder`); this one is for navigation only.

## A component's own heading is an `h2`

The page's title is the one `<h1>` (`PageTemplate`, `LectureTemplate`, the meditation route), and
`RichText` downgrades an authored `h1` to `h2` for the same reason. So a component that titles a
section of a page opens at `h2` and nests from there, and a deeper one skips a level on a page
whose body is that component alone (#289). The gate's `music` target
([tests/a11y/page-types.test.tsx](../../tests/a11y/page-types.test.tsx)) is what catches the skip;
axe reads the level, never the drawn size, and every heading here carries its own text size.

**A repeated row is a list item, not a heading.** `Playlist`'s 27 tracks were headings standing in
for structure they are not: a `<ul>`/`<li>` announces the count and each row's position, which
heading navigation only imitates. The row's title still names its control through
`aria-labelledby`, which resolves against any element. Reach for a heading where a section opens,
and for a list where items repeat.

⚠ **Spell `role="list"` on every `<ul>`.** Tailwind's preflight sets `list-style: none` on every
list in the tree, styled or not, and VoiceOver then drops the semantics the markup exists for.
`tests/guards/list-roles.test.ts` holds it, reading the source because jsdom computes no CSS.

## Common component patterns

A component's props file is the inventory, and [component-rules.md](../component-rules.md) holds
the rules every prop and story follows. [which-component.md](../which-component.md) says which
component a job takes. These are the rules the types cannot state.

### Icon

Import a glyph from `lucide-react` and pass it as a component: `icon={Play}`, never an element. The
atom draws it through `Glyph`, at 1em of the glyph's own font size and `aria-hidden`. A call site
changes one glyph with the `icon:` class variant on the control: `className="icon:text-[1rem]"`. A
glyph that carries meaning with no control around it takes `role="img"` and an `aria-label`.

### Button

`Button` runs an action and takes no `href`: anything that navigates is a `Link`, which takes the
same `color` and `variant`. Never nest one inside the other.

**A page's main action is `floating`, and a form's is `solid`** (owner decision, 2026-12-31). The
design draws a white block for a page and draws no form, so the teal Submit is this site's own.
`link` is the quieter action beside either. A `floating` or `link` button ends in its glyph, and a
`Link` in those looks adds its own arrow. A choice that is on or off is `bordered` with
`aria-pressed`.

An `iconOnly` button draws its glyph alone. Its label is still its `children`, a string: it becomes
the hover hint and the screen-reader name, so the type refuses a second `aria-label`. That makes
the label visible text, declared in `lib/i18n/schema.json` and never under `a11y`.

`Button` guarantees the 44×44 minimum itself, so never add a `min-h-11` at a call site. On a touch
screen a labelled `sm` or `md` button is drawn 44px tall. An icon-only one keeps its drawn size and
takes clicks over 44×44, so two of them need 44px between their centres.

`variant="link"` is the one that keeps the overlay on a touch screen and cancels it under a
mouse, on `Button` and on `Link` alike: a text link's drawn box is its design, and the invisible
44×44 would cover whatever is stacked under it.

### Class variants

A component with variants builds its classes with `tv()` from
[lib/styles/tv.ts](../../lib/styles/tv.ts). It merges conflicting classes, so a caller's `px-6`
replaces the recipe's `px-2` instead of racing it on stylesheet order. The text fields share one
recipe, `components/atoms/form/field-chrome.ts`.

### Link

`Link` is locale-aware, at `components/atoms/Link/`, and it takes its parent's font size. An
`external` link opens a new tab and announces it — as screen-reader-only text after the link's own
words, or folded into the `aria-label` where the caller supplies one, since a label replaces the
accessible name and the anchor's own goes unread.

**`Link` is also the scheme gate for every href the site did not author.** It renders no `href`
at all for anything outside the allowlist `isSafeLinkHref` owns in
[lib/urls/urls.ts](../../lib/urls/urls.ts), so a `javascript:` value configured upstream cannot
run in our origin. **No component opens its own `<a>`** —
[tests/guards/bare-anchors.test.ts](../../tests/guards/bare-anchors.test.ts) holds that, and
AGENTS.md owns the rest, including the one case where a call site gates a value it also passes to
`Link`.

**Only a colour that paints carries `transition-colors`**, so the default `neutral` carries no
`transition-property`: a caller painting its own hover brings the matching transition. At equal
specificity the atom's own would have won on source order.

### Popover

`Popover.Trigger` wires the one control it is given, so it must pass its props and `ref` on, as
`Button` does. The caller's own `<button>` stays the single interactive element: a wrapper carrying
`role="button"` around it is axe `nested-interactive` (#278).

The panel is a non-modal `dialog`, named by its required `aria-label`, and focus moves into it. It is
never a `menu`, which promises arrow-key navigation between its items.

### Form fields

Every form atom sits in an `InputField`, which hands it the id, the ARIA state and `invalid`
through context: pass the atom none of them. `required` is off unless written, as in HTML, and a
field without it says "(optional)", so the form's own validation must agree with it.

### Surfaces

A component never takes a `theme` prop. Anything that should change on a dark background uses a
**job-named colour** from the table in [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md#surfaces), resolved
against the nearest `surface-light` / `surface-dark` ancestor. `:root` is light.

- **Only a component that paints a background sets a surface**, and **a dark ground is `teal` or
  darker**: the dark surface's 70% white is measured there, and falls below 3:1 on anything lighter.
- **A component that sets a surface sets its text colour too.** CSS inherits the colour already
  worked out, not the variable, so plain text inside keeps the colour of the surface outside.
- **A surface the component cannot know comes in as a `surface` prop.** A component painting an
  image cannot tell whether it is dark; SahajCloud's `textColor` says so, and whichever module
  reads that field inverts it into a `Surface` once. Nothing reads it until the redesign.
- **Never set a surface on an interactive element.** Its focus ring sits outside it, on the
  surface around it.
- **A colour that does not change with the surface names its swatch** (`bg-teal`), and owes its own 4.5:1
  against the label it carries; `tests/guards/text-contrast.test.ts` measures each pair a class
  string names.

`layouts/tailwind.test.ts` compiles the real stylesheet and holds the rest, including why
`@theme inline` matters.

### Focus indicator

`focus-ring` is the focus treatment to draw. Put it in the component's base styles, never a
variant map. It fires on `focus-visible:` and not `focus:`, so a mouse click leaves no lingering
ring and a browser without `:focus-visible` keeps its own outline rather than losing both.

Three rules the atoms broke before it existed:

- **A ring colour is inert without a ring width.** `ring-<color>` compiles to `--tw-ring-color`
  and nothing else; only `ring-2` writes the `box-shadow`. `Link` shipped eight colours against no
  width.
- **The ring colour is per surface, never per variant.** A per-variant axis let every light
  colour drift under the 3:1 of WCAG 2.1 SC 1.4.11 — three brand tints measured 2.70, 2.53 and
  1.71 on white. `teal` measures 6.11.
- **Pin `ring-offset-<color>`.** `--tw-ring-offset-color` defaults to `#fff`, so a component on a
  dark surface draws a white band between itself and its ring unless you say otherwise.

Dark surfaces vary — `teal`, a gradient, a photograph — so the dark ring is `white`, which
clears 3:1 on all of them (4.68 on the lightest, `#8a6f56`); a brand colour would not. The dark band stays because it gives that white ring its 3:1 against a white fill, and the
band is per surface, not per variant.

`local/no-focus-ring` ([eslint-rules/index.js](../../eslint-rules/index.js)) refuses a ring under a
focus variant wherever a className is authored, stories included. `Input`, `Select` and `Textarea`
sit outside it by drawing no ring at all: a field marks focus on its border, and a border tint is
not a ring.
