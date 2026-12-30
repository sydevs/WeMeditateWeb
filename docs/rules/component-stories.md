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

[Button](../../components/atoms/Button/Button.stories.tsx) is the worked example. `pnpm lint`,
`pnpm check:docs` and `pnpm check:usage` hold the rules a machine can read; STORYBOOK.md's
*Checks* says which holds what.
