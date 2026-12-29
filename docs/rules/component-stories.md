---
paths:
  - "**/*.stories.tsx"
  - "components/storybook/**"
  - ".storybook/**"
---

# Component stories (Storybook)

The component library is [Storybook](https://storybook.js.org/), published at
`design.wemeditate.com`. **Read [STORYBOOK.md](../STORYBOOK.md) before you write or change a
story**: it is how this repo's kit applies [component-rules.md](../component-rules.md), the rules
for a component's props and its stories, which are copied from SahajAtlasWeb.

```bash
pnpm storybook        # the library, locally
pnpm storybook:build  # the static build, into build/
pnpm exec storybook tools docs show --id atoms-button --no-attach   # what an agent reads
```

The shape every story file has:

- One `<Name>.stories.tsx` beside the component. No `title`: the sidebar follows the folders.
- `Default` first, the component's most common real use, set in the meta's `args`.
- Then named states, most used first: a configuration the site really uses, or a state no setting
  reaches. Never one story per value of a setting.
- A state is `args` first. One the settings cannot reach is a `play` script, never a prop added
  for the story.
- `Matrix` last, only where two settings cross into a look, with `tags: ['!manifest']` written out.
- No `argTypes`, no wrappers, no headings. A control is wrong because a prop's type is: fix the type.
- Every input has `Default`, `Disabled` and `Invalid`.
- The component's description is the JSDoc directly above its declaration, and each of its own
  props carries a one-line JSDoc. `pnpm check:docs` refuses a missing one.

[Button](../../components/atoms/Button/Button.stories.tsx) is the worked example.
