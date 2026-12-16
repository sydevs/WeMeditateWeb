---
paths:
  - "**/*.stories.tsx"
  - "components/ladle/**"
  - ".ladle/**"
---

# Component Development with Ladle

This project uses [Ladle](https://ladle.dev/) for component development and documentation. Ladle
is a lightweight, Vite-powered alternative to Storybook.

**Quick start**:
- Run the component library: `pnpm ladle` (opens at [http://localhost:61000/](http://localhost:61000/))
- Build the static library: `pnpm ladle:build`

**Before you write a story**: read [STORYBOOK.md](../STORYBOOK.md) first. It documents the
story utility components and the required structure. The format is the one SahajAtlasWeb's
`STORYBOOK.md` sets, so a story reads the same in both libraries.

Key requirements:
- Create `ComponentName.stories.tsx` alongside the component.
- Export a single `Default` story, with no `args`. Do not add a second story export.
- Set `title` to the atomic level, with at most one group: `'Atoms'`, `'Atoms / Inputs'`.
- Set `Default.storyName` to the component's name in words: `'Form Field'`.
- Open the story's JSDoc with `ComponentName — what it is.`
- Use the story utility components for all structure, never a raw heading or a hand-rolled
  wrapper. Explain a section in its `description`, never in a `<p>` inside it.
- Use `StoryGrid` for an atom's matrix of two props. A molecule or an organism takes a section per
  variant instead, with `Minimal` and `Maximal` subsections.
- Follow the standard section order, and close with `<div />`.

**Gold standard examples**:
- [Button](../../components/atoms/Button/Button.stories.tsx) — a color × variant grid
- [FormField](../../components/molecules/FormField/FormField.stories.tsx) — `Minimal` and `Maximal`, then one section per concern
