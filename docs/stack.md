# The stack

Which tool does each job, for the jobs no other guide answers — so a job this repo already gave to
a package or a house module does not get a second implementation by hand. The house components and
the conventions around them (`Link`, `Image`, `Icon`, URL spelling, visitor copy, surfaces and
tokens, Mapbox) are in [AGENTS.md](../AGENTS.md), the nested guides, and the path-scoped rules
under [rules/](rules/), each of which loads for the tree it covers; a row here would be their
second copy.

A row is added where the repo has already given the job to a dependency or a house module, after
a review correction, or where the repo has two ways and prefers one. A row a linter can hold
becomes a lint rule and leaves the table.

| Job | Use | Not | Example |
| --- | --- | --- | --- |
| A server route | `hono` | a bare `fetch` handler | `server/routes/robots.txt/route.ts` |
| A carousel | the `useCarousel` hook | `useEmblaCarousel` at the call site | `hooks/useCarousel.ts` |
| Positioning a new floating panel | `@floating-ui/react` | hand-written coordinate maths — and for a tooltip or a dropdown, the atoms already exist | `components/atoms/Dropdown/Dropdown.tsx` |
| The guided audio track | the `hooks/audio` players, over `react-use-audio-player` | a second player beside them — a bare `<audio>` stays right for a layer mixed under the voice | `hooks/audio/useAudioPlayer.ts` |
| A masonry column layout | `react-masonry-css`, inside a `w-full` block wrapper | a hand-rolled column split, or a shrink-to-fit flex parent | `components/molecules/ContentGrid/ContentGrid.tsx` |
| Signing or verifying a JWT | `jose` | a hand-rolled HMAC or base64url step | `server/live-preview.ts` |
| Schema.org structured data | `@unhead/schema-org` | a hand-written JSON-LD `<script>` | `lib/seo/head-html.ts` |

The Zod row is a lint rule instead: `local/no-zod-refine` asks for a built-in parser before a
`.refine()` predicate. [rules/zod-validation.md](rules/zod-validation.md) owns schema placement.
