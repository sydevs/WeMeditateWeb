# Design System Implementation Guide

Component architecture, design tokens and accessibility standards for WeMeditate's React +
Tailwind component library, which uses the Atomic Design methodology.

> **The site's design was removed ahead of a redesign** (sydevs/WeMeditateWeb#404, under
> sydevs/WeMeditateWeb#403). CMS pages, the menu and the footer render as unstyled semantic HTML.
> What this guide describes is what the surviving components still use: the meditation player,
> the lecture and video player, the audio player and music library, the forms, and the atoms
> under them. They already use the redesign's tokens ([design-tokens.md](design-tokens.md)). Its
> components are still being drawn: port them from the design, and add no design of your own here.

## Atomic Design hierarchy

| Level | Definition | Directory |
| --- | --- | --- |
| Atom | Cannot divide further without losing its meaning | `components/atoms/` |
| Molecule | A small group of atoms working as one unit | `components/molecules/` |
| Organism | A complex, distinct section built from molecules and atoms | `components/organisms/` |
| Template | A layout placing organisms into a structure, without real content | `components/templates/` |
| Page | A template filled with real content | `pages/`, in Vike's `+Page.tsx` |

**When in doubt**: start at the smallest classification and promote later; promoting is easier
than demoting.

## Design tokens

The redesign's tokens, fonts and icons are copied from its design repo.
[design-tokens.md](design-tokens.md) has the class for each token, how to port a component, where
the site departs from the design, and how to realign with a newer version. Storybook's Foundations
pages draw them all. Never write a colour, size or corner the design does not name.

### Surfaces

A colour that depends on the background is named by its job, and the nearest `surface-light` or
`surface-dark` ancestor decides its value. `:root` is light. Both are in
[layouts/tailwind.css](../layouts/tailwind.css).

| Class | Light | Dark |
| --- | --- | --- |
| `text-strongest`, `text-strong`, `text-medium`, `text-soft` | greys, darkest first | white |
| `text-brand`, `border-brand` | teal | white |
| `text-error`, `border-error` | a dark coral | white |
| `text-faint`, `text-disabled`, `text-placeholder` | light greys | white at 70% |
| `bg-surface-soft`, `bg-surface-faint` | near-white greys | white at 20% and 10% |
| `border-control`, `border-soft` | greys | white at 70% and 20% |
| `focus-ring` | teal over white | white over teal |

`text-faint` (2.71:1) and `text-disabled` are for words nobody has to read. On `surface-soft`,
`text-soft` falls to 4.19:1, so text there is `text-medium`.

**No product component draws on the dark side yet**, and the tokens have no dark theme: the only
evidence is the story wrappers. Measure the pair against your own surface before you are the first.

## Mobile-first and responsive design

Design for the smallest screen first, then add Tailwind's responsive prefixes for larger ones.

| Prefix | Width | Device |
| --- | --- | --- |
| (none) | 0px+ | Mobile |
| `sm:` | 640px+ | Small tablets |
| `md:` | 768px+ | Tablets, laptops |
| `lg:` | 1024px+ | Laptops, desktops |
| `xl:` / `2xl:` | 1280px+ / 1536px+ | Large desktops |

Apply this to every molecule, organism and template, and to an atom with layout implications — a
container, a spacer, a complex button.

[docs/rules/design-system.md](rules/design-system.md) owns the 44×44px touch target, the
component conventions and the route-announcer rule.

## Component architecture

Each component lives in its own directory: the component, its types, an `index.ts` barrel and
optionally a README with its API.
[components/atoms/README.md](../components/atoms/README.md) indexes the atoms.

A component imports from its own level or a lower one, never a higher one: an atom's contract
with a molecule lives with the atom.
[tests/guards/atomic-imports.test.ts](../tests/guards/atomic-imports.test.ts) holds the rule.

**All four levels keep their `index.ts` barrel**, so the redesign has the structure to export
into — do not delete one for having no importer today (#412).

### SVG components

A standard UI icon comes from `lucide-react`, and the design's own icons are imported from
`assets/icons/` ([design-tokens.md](design-tokens.md#port-a-component-from-the-design)). Give any
other SVG its own component file beside the one component that draws it, and move it to
`components/atoms/` when a second one needs it.

- Suffix the name with `Svg`, extend `ComponentProps<'svg'>`, and size through `className`, never
  a custom size prop.
- Use `currentColor` for every fill and stroke, so the graphic inherits the surrounding text
  colour, and keep the default `className` from the inline version you extracted.

### Naming conventions

Components and their files are PascalCase and match. Props are camelCase, with a boolean
prefixed `is`, `has`, `should` or `can`. A custom CSS class is kebab-case; a Tailwind utility is
better.

## When to extract a component

| Use direct Tailwind classes when | Extract a component when |
| --- | --- |
| The styling is simple | It carries state, effects or event handlers |
| The styling is specific to one page | It repeats in 3 or more locations |
| It is used in only 1–2 places | It composes several atoms |
| It has no behavior | It needs many conditional styles or variants |
| | It renders as different elements |

If a wrapper only repeats Tailwind classes with no logic, use the classes directly instead: the
project removed its `Text` component for exactly that, and callers now write the classes
themselves.

## Size variants

Use a three-tier scale: `sm` for a compact element, `md` (the default) for most content areas,
`lg` for a hero. Scale each tier roughly 20–30% over the previous one, gaps included, implement
all three, and test each at every breakpoint.

## Width control

`w-full` and a narrower `w-*` class have the same CSS specificity, so overriding `w-full` with
`className="w-64"` does not work reliably: whichever rule comes last in the generated stylesheet
wins, not whichever comes last in the JSX. Use `max-w-*` instead, since `max-width` composes with
`width: 100%`, or a sized container where you also need centering or a shared width.

## Subcomponent extraction

Extract a subcomponent into the same file when the pattern repeats 2–3 times within one parent,
is specific to that parent, and removes 30 or more duplicate lines. Define it above the parent's
export with its own prop interface, exported or not. Several different parents using it means a
separate atom instead.

## Rich text rendering

`components/organisms/RichText/` renders SahajCloud's Lexical content through
`@payloadcms/richtext-lexical/react`, with converters for headings, links, relationships and
uploads. Custom Page blocks are keyed by `blockType` in `blockConverters.tsx`; a block with no
entry renders nothing.

## Locale-aware components

Use the `Link` atom for internal navigation. A component that needs the locale itself reads it
from `useLocale()` in `hooks/usePageContext.ts`: vike-react's own `usePageContext()` returns
`undefined` under the unit suite, which mounts no Vike provider. Storybook mounts one, so a story
cannot show this.

## State management

`useState` for state local to one component, a page's `+data.ts` and `useData()` for server
state, Vike's routing for URL state. React Context is the exception here, not the default: reach
for it only when composition does not work.

## Performance

- Serve images as WebP with a `<picture>` fallback.
- **A page's hero needs `loading="eager"` and `fetchPriority="high"`, never a CSS
  `background-image`.** Pass both to `<Image>`, which spreads a caller's props after its own
  `loading="lazy"` so they win. React hoists a `<link rel="preload" as="image">` for any image
  that is not `loading="lazy"` — but not inside a `<picture>`, which trades the preload for the
  WebP fallback above. Set them on one or two images per page; marking everything prioritizes
  nothing. A hero that must fill a sized parent hand-rolls its `<img>`, because the atom's
  container owns that layout and #145 deferred a fill mode. The meditation player's frame is the
  worked example.
- **A component's first-render state must produce visible markup.** Gating an element on
  `opacity-0` until a `useState(true)` clears ships it invisible from the server and out of LCP
  contention. Enter a loading state only after the first render (#145).
- Lazy-load a heavy component with `React.lazy` inside `<Suspense>`, and memoize an expensive
  computation or a callback passed to a memoized child.

## Accessibility (WCAG 2.1 AA)

| Area | Requirement |
| --- | --- |
| Keyboard | Every interactive element is reachable in the visual tab order, drawing `focus-ring` and never a hand-written ring. Escape closes a modal or dropdown. |
| Semantic HTML | Landmarks and headings in order, `<button>` for an action and `<a>` for navigation. |
| ARIA | Only where semantic HTML falls short — `aria-expanded` on a dropdown trigger, `aria-busy` on a loading button. |
| Color contrast | 4.5:1 for normal text, 3:1 for large text (18pt+) and UI components. A logotype and pure decoration owe neither — `aria-hidden` alone does not make informative text decorative. Name a colour by its job ([Surfaces](#surfaces)): `tests/guards/text-contrast.test.ts` measures each pair a component spells. |
| Alt text | A decorative image takes `alt=""` and `role="presentation"`; an informative one needs a real description. |
| Forms | Every input pairs with a `<label htmlFor>`, and an errored field sets `aria-invalid` and `aria-describedby` pointing at an `id` with `role="alert"`. |

## Motion

Honouring reduced motion is a house convention here, not a conformance item: WCAG 2.1 puts
animation from interactions at AAA (2.3.3), and 2.2.2 Pause, Stop, Hide starts above five seconds.
A JavaScript-driven animation a visitor's own action triggers checks
`prefers-reduced-motion: reduce` and skips it.

## Tailwind configuration

[layouts/tokens.css](../layouts/tokens.css) holds the design's theme and
[layouts/tailwind.css](../layouts/tailwind.css) the site's own additions. There is no `tailwind.config.ts`, and adding one changes nothing without an
`@config` directive pointing at it. Change the stylesheets and nothing else —
[docs/rules/tailwind.md](rules/tailwind.md) has what it scans and the guard holding utilities
to it.

**v4 gradient syntax**: Tailwind v4 renamed the gradient-direction utilities. Use
`bg-linear-to-b`, not the v3 `bg-gradient-to-b`, and the same for every other direction.

## Cloudflare Images

The `<Image>` atom resolves an `imagedelivery.net/` URL to a flexible variant, `width=<n>`, plus
a matching `srcset`. SahajCloud sends every image URL with a `/public` variant segment already on
it, so the variant **replaces** that segment rather than being appended. A non-Cloudflare URL
stays unchanged.

[lib/media/cloudflare-images.ts](../lib/media/cloudflare-images.ts) owns the aspect ratios, their
width ladders and the size tiers. A tier undefined for a ratio falls back to `medium`, then to
that ratio's smallest width, so the width it picks is deterministic. Flexible variants need no
dashboard entry per width, so that module is the whole list.

**An `aspectRatio` is what asks for a variant at all, and a `sizes` is what makes the srcset
worth having.** Without the ratio the atom hands the URL through untouched, so the box gets the
full-size original. Without a `sizes` the browser may fetch 800px into a 48px tile (#146).

Each prop is held by what can hold it. **`sizes` is required by `ImageProps`**, so `tsc` faults
a call site that declares no box — including one forwarding its own `sizes` of `undefined`, the
spelling a lint selector reads as compliant (#206). A component that renders an `<Image>` it does
not size therefore takes a `sizes` of its own and passes it on, the length chosen where the
container width is. **`aspectRatio` is held by `local/image-aspect-ratio`**
([eslint-rules/index.js](../eslint-rules/index.js)), which says why no type can.
[tests/guards/image-variants.test.ts](../tests/guards/image-variants.test.ts) proves the rule is
still wired to the tree, and pins the raw `<img>` population it cannot reach.

## Icons

Icons come from [Lucide](https://lucide.dev/), imported from `lucide-react` and passed as children.
The icon section of [rules/design-system.md](rules/design-system.md) has the naming rule.

## Component stories

Every component needs stories; [STORYBOOK.md](STORYBOOK.md) says how they are written, and
[component-rules.md](component-rules.md) holds the rules for a component's props and its stories.
`pnpm storybook` serves the library.

## Manual testing checklist

Before marking a component complete, check that it renders on mobile, tablet and desktop; works
by keyboard with a visible focus indicator; handles its loading and error states; and survives
short and long content in every locale.

## Resources

- [AGENTS.md](../AGENTS.md) — repo-wide conventions and the rule map
- [docs/rules/design-system.md](rules/design-system.md) — the `components/**` rule that points
  here, plus the conventions this guide does not cover
- [server/CACHING.md](../server/CACHING.md) — SahajCloud caching
- [Atomic Design Methodology](https://atomicdesign.bradfrost.com/chapter-2/)
- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
