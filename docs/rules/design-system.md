---
paths:
  - "components/**"
  - "layouts/**"
  - "pages/**"
---

# Design System

This project uses the Atomic Design methodology, mobile-first and to WCAG 2.1 AA.
[DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md) holds the token values, the atomic hierarchy, the
breakpoints, the accessibility rules and the motion convention; read it before you create or
classify a component, and [STORYBOOK.md](../STORYBOOK.md) before you write a story.
[components/atoms/README.md](../../components/atoms/README.md) indexes the atoms.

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
  (`Input`'s `DEFAULT_ICONS`); a `Map` does not satisfy the rule, because `.get()` is read as the
  call. Guard the index with `Object.hasOwn`, or `toString` resolves to a prototype method.

## A ref is an ordinary prop — never `forwardRef`

React 19 passes `ref` through `props`, so a component that takes one destructures it beside the
rest and sets no `displayName`. The five form atoms are the worked examples.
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
through `{...props}`. `tests/guards/form-atom-refs.test.tsx` makes it a failing test for the five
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
first: `ColumnCarousel`'s dots sat on 16px centres, so tapping the dot you could see selected the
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
leave a keyboard no way to pause (#278); `ContentCarousel`'s arrows withdraw, because each hides
where pressing it would do nothing. `tests/guards/faded-controls.test.ts` holds the choice,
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

## Common component patterns

A component's props file is the inventory. These are the rules its types cannot state.

### Icon

`Icon` wraps Heroicons and takes an **`icon` prop**, not `name`: `<Icon icon={HeartIcon} />`.
Heroicons v2 renamed some v1 icons — the
[v2 migration guide](https://github.com/tailwindlabs/heroicons/releases/tag/v2.0.0) has them.

### Button

`Button` renders as a link when you pass `href`, so `disabled` and `type` are a type error beside
one, and the link props arrive from `Link`. Never nest a `Link` inside a `Button`. Use `href` for
navigation, `onClick` for a JavaScript action.

`Button` guarantees the 44×44 minimum itself, at every size and in both forms, so never re-add a
`min-h-11` at a call site. A button that has to *shrink* to that floor needs `truncate` and
`size="xs"`: the label ellipsises, and `xs` is the one size whose padding fits inside 44px, while
`sm` upwards carry 48px or more that no `min-width` shrinks. The `Button` story's **Carousel
Navigation** example is the worked one.

### Link

`Link` is locale-aware, at `components/atoms/Link/`, and its size defaults to `inherit`. An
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

An atom that takes an `href` delegates to `Link`, typing that branch as
`Omit<LinkProps, 'size' | 'variant'>` so the link props arrive from the atom rather than being
restated, and casting nothing.

**Only a variant that paints a colour carries `transition-colors`**, so `unstyled` carries no
`transition-property`: a caller painting its own hover brings the matching transition. At equal
specificity the atom's own would have won on source order.

### Dropdown

`trigger` is a function, and **the control it renders must spread the props it is handed**. They
carry the reference, the ARIA state and the click handler, so the caller's own `<button>` is the
single interactive element and the single tab stop. A wrapper carrying `role="button"` around a
focusable control is axe `nested-interactive`, serious (#278), and the atom has none to fall back
on — a trigger rendering a `<span>` is operable by nothing.

```tsx
<Dropdown trigger={(props) => <Button {...props}>Open</Button>}>
```

`role` says what the panel is. The default, `disclosure`, is a list of `DropdownItem` links: no
role on the panel, no popup named by the trigger, the APG disclosure pattern. Anything else is a
non-modal `dialog` named by `ariaLabel`. There is no `menu`: it promises arrow-key navigation the
atom does not implement, and axe reports a `menu` holding links as `aria-required-children`.

In `openOnFocus` mode focus arrives at a child of the trigger, so the wrapper keeps the reference
and the trigger gets an empty object.

### Heading

`level` is the outline; `styleAs` is the size. **`styleAs="none"` emits no type classes at all**,
for a heading whose size its own `className` draws — without it `levelStyles` wins on source
order, and a caller working around that owns the level too.

### Divider

[LeafDivider](../../components/atoms/LeafDivider/LeafDivider.tsx) centres the ornament over the
rule, with the ground colour breaking the line behind it. Do not rebuild that stack.

### Surfaces

A component never takes a `theme` prop. Anything that should change on a dark background uses a
**surface token** from the table in [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md#surfaces), resolved
against the nearest `surface-light` / `surface-dark` ancestor. `:root` is light.

- **Only a component that paints a background sets a surface**, and **a dark ground is a `900`
  step, never an `800`**: the dark surface draws `text-primary` as `teal-300`, which clears 4.5:1
  on `teal-900` (5.71) and on nothing lighter (#179).
- **A surface the component cannot know comes in as a `surface` prop.** `Splash` paints an image,
  and only SahajCloud's `textColor` says whether it is dark; `lib/content/blocks.ts` inverts that
  field into a `Surface` once. `LayoutChrome` hands the header a band carrying it, which cannot be
  a wrapper: a wrapper is the sticky nav's containing block, and the nav stops pinning (#204).
- **Never set a surface on an interactive element.** Its focus ring sits outside it, on the
  surface around it.
- **A colour that does not change with the surface names its scale step**, and owes its own 4.5:1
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
  colour drift under the 3:1 of WCAG 2.1 SC 1.4.11 — `teal-500` 2.70, `coral-500` 2.53,
  `gray-400` 1.71 on white. `teal-600` measures 3.85.
- **Pin `ring-offset-<color>`.** `--tw-ring-offset-color` defaults to `#fff`, so a component on a
  dark surface draws a white band between itself and its ring unless you say otherwise.

Dark surfaces vary — `teal-900`, a brown gradient, a photographic splash — so the dark ring is
`white`, which clears 3:1 on all of them (4.68 on the lightest, `#8a6f56`); a brand colour would
not. The dark band stays because it gives that white ring its 3:1 against a white fill, and the
band is per surface, not per variant.

`local/no-focus-ring` ([eslint-rules/index.js](../../eslint-rules/index.js)) refuses a ring under a
focus variant wherever a className is authored, stories included. `Input`, `Select` and `Textarea`
sit outside it by drawing no ring at all: a field marks focus on its border, and a border tint is
not a ring.

## Refactoring a custom className to a variant

Replace a custom `className` with a built-in variant when the styling already matches one closely.
A small colour or weight difference is an acceptable trade for consistency, and the `className`
keeps only what the variant does not cover. Grep for the component plus a custom `className` to
find candidates, move each hit's size into the `size` prop, and check the visual diff.
