# Atoms

Atoms are the foundational UI elements of the WeMeditate design system. Each one is the smallest
functional piece — it cannot divide into smaller pieces without losing its meaning.

## Component index

| Category | Components |
| --- | --- |
| Navigation | Link, SkipLink |
| Actions | Button, Popover |
| Form inputs (`form/`) | Input, Textarea, Checkbox, Select |
| Media | Image |
| Feedback | Spinner |

[docs/which-component.md](../../docs/which-component.md) says which one a job takes, and the
component library shows each with its props: `pnpm storybook`.

The site's design was removed ahead of a redesign (sydevs/WeMeditateWeb#404): these are the atoms
the surviving components use. Use Tailwind utility classes directly for text styling; there is no
text component.

## Import

Import from the barrel:
```tsx
import { Button, Input, Image } from '.'
```

Or import a single component directly:
```tsx
import { Button } from './Button'
```

Those relative paths work inside `components/atoms/`, where `.` is the barrel and
`./ComponentName` is a single component. From anywhere else, import through `@/components/atoms`.

## Design principles

1. **Single responsibility** — each atom does one thing well.
2. **Composability** — atoms combine into molecules and organisms.
3. **Accessibility** — WCAG 2.1 AA, with the right ARIA attributes.
4. **Type safety** — full TypeScript prop types.
5. **Tailwind first** — built from Tailwind utility classes.
6. **Mobile first** — responsive by default.

## Component guidelines

**Props**: follow [docs/component-rules.md](../../docs/component-rules.md), which `pnpm lint`,
`pnpm check:docs` and `pnpm check:usage` hold. Extend the native HTML element's props where it
fits, take a shared shape from [props.ts](props.ts), and use a discriminated union for mutually
exclusive props.

**Styling**: use Tailwind utility classes directly, following the tokens in
`layouts/tailwind.css`. Accept a `className` prop for the caller to extend styling. Draw the
keyboard focus state with the `focus-ring` utility, never with a hand-written ring. Colour
anything that should change on a dark background with a surface token (`text-fg`,
`text-primary`, `border-line`, …), never a `theme` prop.

**Accessibility**: use semantic HTML, add ARIA attributes where semantic HTML falls short, and
support keyboard navigation and screen readers.

For token values, the full component architecture, and worked examples, see
[DESIGN_SYSTEM.md](../../docs/DESIGN_SYSTEM.md).

## Related documentation

- [DESIGN_SYSTEM.md](../../docs/DESIGN_SYSTEM.md) — tokens, architecture, and implementation guidelines
- [docs/component-rules.md](../../docs/component-rules.md) — the rules for props and stories
- [STORYBOOK.md](../../docs/STORYBOOK.md) — the component library and how a story is written
- [docs/rules/design-system.md](../../docs/rules/design-system.md) — the `components/**` rule Claude Code loads automatically
- [AGENTS.md](../../AGENTS.md) — repo-wide conventions and a map of the rules, skills, and reference docs

## Add a new atom

1. Follow the component-directory layout in
   [DESIGN_SYSTEM.md](../../docs/DESIGN_SYSTEM.md#component-architecture).
2. Create the component directory, with `Component.tsx` and `index.ts`.
3. Give the component and each prop of its own a one-line comment: the library's Docs page and
   the agent tooling read them.
4. Add `Component.stories.tsx` beside it, as [STORYBOOK.md](../../docs/STORYBOOK.md) describes.
5. Export the component from `atoms/index.ts` once a caller imports it from there. `pnpm knip`
   fails on a barrel line nothing reads.
6. Add it to the component index table above, and to
   [docs/which-component.md](../../docs/which-component.md).
7. Test it across breakpoints, and check its accessibility.
