---
paths:
  - "layouts/*.css"
---

# Tailwind CSS

Tailwind v4 runs through the `@tailwindcss/vite` plugin, with CSS-first configuration.

**The theme is in two files.** [layouts/tokens.css](../../layouts/tokens.css) restates the design
system's tokens, and a test compares it with the design's own `tokens.json`: never add a value of ours
there. [layouts/tailwind.css](../../layouts/tailwind.css) holds what is the site's own: the overrides,
the surfaces, the utilities and one animation. [design-tokens.md](../design-tokens.md) maps each token to
its class.

**Tailwind's own colours, text sizes, weights, line heights, tracking, corners and shadows are
cleared**, so `text-sm`, `rounded-lg` and `bg-teal-600` compile to nothing. Its spacing scale stays.

⚠ **A new token name also goes in `TOKEN_NAMES`** ([lib/styles/tv.ts](../../lib/styles/tv.ts)).
Without it tailwind-merge takes `text-body` for a colour and drops it beside `text-soft`, silently.

**There is no JavaScript config file, and adding one back changes nothing on its own.** v4 reads
a config file only through an `@config` directive, so a `tailwind.config.ts` that no stylesheet
points at is dead — which is what #176 deleted.

**The `@source` lines are the whole scan set.** `@import "tailwindcss" source(none)` turns
automatic source detection off, so `components/`, `pages/` and `layouts/` are all Tailwind reads.
A class-shaped string anywhere else emits nothing — a test fixture, a code comment, or a sentence
in this file. Before `source(none)`, 18 utilities in the production stylesheet came from exactly
those places, six of them from doc lines telling a reader *not* to write the class (#186).

**A new top-level directory that authors a className needs a fourth `@source` line** in
[layouts/tailwind.css](../../layouts/tailwind.css). Without one its classes compile to no CSS, and
the failure shows as an unstyled element on first render. `hooks/` is the live code directory
outside the set today, and it authors no class.

**A utility naming an undeclared token compiles to nothing, and nothing warns.**
`tests/guards/theme-utilities.test.ts` catches that by asking Tailwind. It compiles each candidate
against the real stylesheet through `candidatesToCss`, which answers `null` when the utility emits
no CSS, so the guard models no token sets and no keywords: `text-center` and `font-stretch-expanded`
compile and pass, `text-error-light` and `rounded-pill` do not and fail. A `/50` opacity and a
trailing `!` go to the compiler with the utility; a variant prefix is dropped, since it can make
neither a dead utility live nor a live one dead.

**Reach** comes from Tailwind too, for the colour namespace: a root takes a colour exactly when
`<root>-<a declared colour token>` compiles, which is 51 roots today and follows a version bump on
its own. `font` and `rounded` are named by hand, because probing those namespaces needs an
ambiguous value (`lg` compiles under `w-` and `blur-` as well). A root outside that set is
unwatched, never wrongly flagged. Three shapes stay out of scope on purpose: an arbitrary value
(`text-[16px]`, `bg-(--var)`) names no token, a match preceded by `<word>-` is a slug rather
than a utility, and a match followed by `:` or `=` is CSS rather than a class — 44 kebab-case
property names sit under a watched root, and a declaration, an arbitrary property
(`[stroke-width:2px]`) and an SVG attribute all put a separator straight after the name. A
`<style>` block and a `style` prop are blanked whole instead, because a CSS *value* carries no
separator. Stories are scanned; specs are not.

The guard also checks the scan set against the tree: every top-level directory whose `.ts`/`.tsx`
authors a `className` must have an `@source` line. A `class=` attribute inside an imported SVG
sits outside that check, since an exported SVG styles its own `cls-N`.

**A named bundle of classes is an `@utility`, not a copied class string.** The project utilities
live in [layouts/tailwind.css](../../layouts/tailwind.css): `focus-ring` and the two touch-target
utilities that [design-system](design-system.md) documents. A rule
with a name is greppable and lintable; the same eight classes pasted into three components are
none of those things, and dropping one of them fails silently. A styling concern shared across
components keeps its CSS here; TypeScript only chooses which class to apply.

⚠ **A custom utility is emitted before Tailwind's own**, so a core utility touching the same
property wins on the same element — `min-w-0` beats `touch-target`'s `min-width`. Drop the core
class rather than stacking the two.

**A class the scanner cannot see goes in `@source inline()`, not in a literal list.** Tailwind
scans source text, so a class built at runtime — `` `sm:col-span-${span}` `` from a
SahajCloud-authored width — produces no CSS and the rule silently does nothing. Declare the range in
[layouts/tailwind.css](../../layouts/tailwind.css), beside the `@source` paths:

```css
@source inline("sm:col-span-{1..12}");
```

Scanner configuration belongs in the CSS. Writing the twelve variants out in the component to
keep them scannable puts a CSS concern in a `.tsx` file, and the next person must guess why.

**A ternary over whole literals is not that case.** The scanner sees every arm, so nothing needs
declaring. Folding the arms into one interpolated string is what loses the rule (#193). The rule
above fires on a class *built* from runtime data, not on a choice between classes.

**Fonts**: [layouts/fonts.css](../../layouts/fonts.css) loads Raleway, the design's one typeface, in
weights 400, 500, 600 and 700, as WOFF2 from [public/fonts/raleway/](../../public/fonts/raleway/).
