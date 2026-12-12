# The stack

Which tool does each job, for the jobs where this repo already chose one. Read it before you
write code, so a job the repo gives to a package or a house module does not get a second
implementation by hand.

A row is added after a review correction, or where the repo has two ways and prefers one. A row a
linter can hold becomes a lint rule and leaves the table.

**Only jobs no other guide answers.** The house components and the conventions around them —
`Link`, `Image`, `Icon`, URL spelling, visitor copy, surfaces and tokens, Mapbox — are in
[AGENTS.md](../AGENTS.md) and the path-scoped rules under [rules](rules), which load for the trees
they cover. A row here would be their second copy.

| Job | Use | Not | Example |
| --- | --- | --- | --- |
| A server route | `hono` — a `Hono` app registered in the route barrel | a bare `fetch` handler | `server/routes/index.ts` |
| A carousel | the `useCarousel` hook | `useEmblaCarousel` at the call site | `hooks/useCarousel.ts` |
| Positioning a tooltip, dropdown or popover panel | `@floating-ui/react` | hand-written coordinate or collision maths | `components/atoms/Tooltip/Tooltip.tsx` |
| Audio playback | the `hooks/audio` players, over `react-use-audio-player` | a bare `<audio>` element | `hooks/audio/useAudioPlayer.ts` |
| A masonry column layout | the `MasonryGrid` molecule, over `react-masonry-css` | splitting items into columns by hand | `components/molecules/MasonryGrid/MasonryGrid.tsx` |
| Signing or verifying a JWT | `jose` | a hand-rolled HMAC or base64url step | `server/live-preview.ts` |
| Schema.org structured data | `@unhead/schema-org` | a hand-written JSON-LD `<script>` | `lib/seo/head-html.ts` |
| Enlarging an image | the `Lightbox` molecule, over `yet-another-react-lightbox` | a hand-rolled modal and backdrop | `components/molecules/Lightbox/Lightbox.tsx` |

Runtime validation is Zod, and [rules/zod-validation.md](rules/zod-validation.md) owns where each
schema lives. `pnpm lint` holds the one part prose could not: `local/no-zod-refine` asks for a
built-in parser before a `.refine()` predicate.
