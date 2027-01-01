# Design tokens, fonts and icons

The redesign's look comes from the design system in `sydevs/wm-redesign` (private), under
`design-system/project/`. This repo holds a copy, so a component drawn there can be built here
without translating its colours, sizes or names.

**Copied from `sydevs/wm-redesign@48d10748` (2026-12-24), a draft.** Change this line with every
realignment.

| Design's file | Here | Written by |
| --- | --- | --- |
| `tokens.json` | [layouts/tokens.json](../layouts/tokens.json) | the design; copy it whole, never edit it |
| `tokens.css` | [layouts/tokens.css](../layouts/tokens.css) | us, from `tokens.json`: the same variables, plus the Tailwind class for each |
| `fonts/` | [public/fonts/raleway/](../public/fonts/raleway/), loaded by [layouts/fonts.css](../layouts/fonts.css) | the design |
| `assets/Icons-*/` | [assets/icons/](../assets/icons/) | the design |
| — | [layouts/tailwind.css](../layouts/tailwind.css) | us: what the design lacks, and where we depart from it |

[tests/guards/design-tokens.test.ts](../tests/guards/design-tokens.test.ts) holds the copy, the
classes and the fonts together.

## From a token to a class

| Token | Class | Note |
| --- | --- | --- |
| `text-soft`, `text-brand` | `text-soft`, `text-brand` | colour of text |
| `surface-soft` | `bg-surface-soft` | |
| `border-control` | `border-control` | |
| `teal`, `grey-300` | `bg-teal`, `text-teal`, `border-teal`, … | only where no `text-`, `surface-` or `border-` token names the job |
| text style `body` | `text-body` | size, weight, line height and tracking in one class |
| `gap-items` | `gap-items`, or `mt-gap-items` for a margin | |
| `inset-page` | `px-inset-page` | |
| `space-16` | `p-4` | Tailwind's own scale: divide by 4 |
| `radius-card` | `rounded-card` | |
| `shadow-tile` | `shadow-tile` | |
| `border-1`, `border-1_5`, `border-2` | — | no class: read the variable, as in `border-(length:--border-1_5)` |
| `weight-medium`, `line-tight`, `track-caps` | `font-medium`, `leading-tight`, `tracking-caps` | only to change a text style |

- **Nothing else exists.** Tailwind's own colours, text sizes, weights, line heights, tracking,
  corners and shadows are cleared, so `text-sm` or `rounded-lg` compiles to nothing and
  `tests/guards/theme-utilities.test.ts` fails.
- **A title has a phone size and a wide one**, and the design switches at 1024px:
  `text-display-m lg:text-display-xl`. The token's note names its partner.

## Port a component from the design

1. Find it in the design repo: `design-system/components/` has studies, and the website prototype
   has most of the rest. Run `python3 prototypes/website/prototype/build.py --serve` and open
   `#home--look-ds`, the look that uses the tokens. Read each token's `usage` too. Where a study and
   the prototype disagree, ask.
2. Look for the component in [which-component.md](which-component.md) first. Most of the design's
   buttons, fields and notices are an existing atom with a different prop.
3. Turn each `var(--…)` into its class by the table above. The variables themselves are declared here
   too, so a rule with no class can keep `var(--teal)` as it is.
4. Import an icon as a component and pass it where the atoms take one:

   ```tsx
   import Close from '@/assets/icons/ui/close.svg?react'

   <Button iconOnly icon={Close}>{t('common.close')}</Button>
   ```

   The site's current components draw Lucide icons. Which set the site keeps is undecided, so follow
   the components around yours.
5. Name colours by job (`text-soft`), not by swatch (`text-grey-700`): only the first kind changes on
   a dark background ([Surfaces](DESIGN_SYSTEM.md#surfaces)).
6. Add stories, as [STORYBOOK.md](STORYBOOK.md) says.

## Where the site departs from the design

Each value of ours is in `layouts/tailwind.css`, with the design's own and the reason beside it.

The components depart in two places:

- **A form's Submit is filled teal**, where every button of the design is white. The design's Primary
  button study draws a teal pill instead, and that choice is open.
- **A focused field's outline is 2px**, where the design draws 1.5px, which many screens round down
  to the 1px of a field at rest.

Raleway has no fixed-width digits, so a running clock shifts slightly each second. That was accepted
on 2026-12-31 and raised with the designer.

## Realign with a newer design

Written for a Claude session, in a fresh worktree. `<design>` is a clone of `sydevs/wm-redesign`.

1. **Read what changed** since the commit named at the top:
   `git log -p <commit>.. -- design-system/project/tokens.json`, run in `<design>`, and its
   `design-system/project/README.md`. A renamed token shows as one removed and one added.
2. **Copy the design's files.** For icons and fonts, delete the old folder's files first, so one the
   design dropped goes too.
   - `tokens.json` over `layouts/tokens.json`
   - `fonts/*.woff2` and the licence over `public/fonts/raleway/`
   - `assets/Icons-UI`, `-Media`, `-Content`, `-Mood`, `-Brand` over `assets/icons/ui`, `media`,
     `content`, `mood`, `brand`
3. **Run `pnpm vitest run tests/guards/design-tokens.test.ts lib/seo/site-identity.test.ts`** and
   fix what it names, until it passes:

   | Failure | Change |
   | --- | --- |
   | *declares every token* | the variables at the top of `layouts/tokens.css` |
   | *compiles … to its token* | the token's line in that file's `@theme` block |
   | *draws text-…* | the text style's four lines in `@theme`, or its `@utility` |
   | *loads the files the design names* | `layouts/fonts.css` |
   | *knows every token name* | `TOKEN_NAMES` in `lib/styles/tv.ts` |
   | *needs its own …* | the design now passes contrast: delete our value from `layouts/tailwind.css` and its line in `OVERRIDES` |
   | *keeps the theme colour equal* | `THEME_COLOR` in `lib/seo/site-identity.ts` |

   A new kind of token (a second theme, motion, breakpoints) needs a mapping of its own: add it to
   `tokens.css` and to the test together. If the design adds a dark theme or a focus colour, use it
   in place of ours.
4. **Find the classes that lost their token**: `pnpm vitest run tests layouts components` and
   `pnpm typecheck`. An icon that went away fails the type check or the build.
5. **Look at it**: `pnpm storybook`, Foundations first, then every component. A changed value passes
   every test and can still look wrong.
6. **Update the commit and date at the top**.
