# The stack

Which package or house module does each job here. The builder and the scout read this before code
is written, so a job the repo already gave an owner does not get a second implementation by hand.

- **A row is a job with one owner here that a builder could write a second time.**
- **A ban on a syntax lives only in lint.** `local/no-zod-refine` is one.
- **A job-to-owner row stays even where a check backs it**: this table is read before the code is
  written, and the check only after.
- **A job a guide owns is one line pointing at the guide**, never a second copy of its rule.

## A check holds these

`OWNED` and its neighbours in [eslint.config.js](../eslint.config.js) refuse the **Not** column,
except where the row names a guard.

| Job | Use | Not | Example |
| --- | --- | --- | --- |
| A SahajCloud read | a read exported from `@/server/sahajcloud` | `@payloadcms/sdk` at a call site, or a deep import of `@/server/sahajcloud/<file>` | `server/sahajcloud/index.ts` |
| The type of a SahajCloud record | a `Pick` from `lib/content/records/` | the generated record from `payload-types.ts`, or an interface written by hand | `lib/content/records/page.ts` |
| A call over the network | a `sahajCloudFetch*` reader or the SDK, under `server/sahajcloud/` | a bare `fetch` — the three browser calls to this site's own `/api` are named owners | `server/sahajcloud/fetch.ts` |
| A warning on a read | `warnOnce` | `Sentry.captureMessage` where a render reaches it | `server/error-utils.ts` |
| The guided audio track | the `hooks/audio` players | `react-use-audio-player` at a call site, or a second player beside them — a bare `<audio>` stays right for a layer mixed under the voice | `hooks/audio/useAudioPlayer.ts` |
| Signing or verifying a JWT | `jose`, in `server/live-preview.ts` | a hand-rolled HMAC or base64url step | `server/live-preview.ts` |
| Schema.org structured data | `@unhead/schema-org`, in `lib/seo/head-html.ts` | a hand-written JSON-LD `<script>` | `lib/seo/head-html.ts` |
| A video | the `VideoPlayer` molecule | `@videojs/*` at a call site | `components/molecules/VideoPlayer/index.tsx` |
| An authored form and its captcha | the `FormBuilder` organism | `react-hook-form` or Turnstile at a call site | `components/organisms/FormBuilder/FormBuilder.tsx` |
| Copying to the clipboard | the `useClipboard` hook | `navigator.clipboard` | `hooks/useClipboard.ts` |
| Sentry in the Worker | `@sentry/cloudflare` | another `@sentry/*` package under `server/` or in `+server.ts` | `server/error-utils.ts` |
| A component's class variants | `tv()` from `lib/styles/tv.ts` | `tailwind-variants` or `tailwind-merge` at a call site | `components/atoms/Button/Button.tsx` |
| A select, a popover or a hover hint | the `Select` and `Popover` atoms, and an `iconOnly` `Button`, which draws its own hint | `@radix-ui/*` at a call site, a native `<select>`, or a second floating library | `components/atoms/Popover/Popover.tsx` |
| A link | the `Link` atom | a raw `<a>` (`tests/guards/bare-anchors.test.ts`) | `components/atoms/Link/Link.tsx` |
| An image's URL or `srcSet` | the `Image` atom, or `lib/media/cloudflare-images.ts` under it | a Cloudflare image URL built by hand, or a seventh raw `<img>` (`tests/guards/image-variants.test.ts`) | `components/atoms/Image/Image.tsx` |
| The locale or the origin, in a component | `useLocale`, `useOrigin`, `useOptionalPageContext` | `usePageContext()` from `vike-react`, which is `undefined` under the unit suite, where no Vike provider is mounted | `hooks/usePageContext.ts` |
| A cacheable response's `Cache-Control` | a constant from `server/cache-headers.ts` | a lifetime written at a route (`local/no-cache-lifetime`) | `server/routes/oembed/route.ts` |
| A focus indicator | the `focus-ring` utility | a ring under a focus variant (`local/no-focus-ring`) — a field marking focus on its border draws no ring | `layouts/tailwind.css` |

## Only this table holds these

| Job | Use | Not | Example |
| --- | --- | --- | --- |
| A server route | `hono` | a bare `fetch` handler | `server/routes/robots.txt/route.ts` |
| Retrying a read, or degrading one | `withRetry`, `degrade` | a hand-written loop or fallback | `server/sahajcloud/related.ts` |
| A URL on this site | `lib/urls/urls.ts`, `lib/urls/document-routes.ts` | a path or an origin joined at the call site | `lib/urls/urls.ts` |
| A slug or an anchor id | `slugify` | a second slugifier | `lib/urls/slugify.ts` |
| What a SahajCloud record means — a blank title, a poster, a length, frames | `toLectureData`, `toMeditationData` or `toTrack` in `lib/content/records/` | the same rule decided again at a page, a template or a `<head>` builder | `lib/content/records/lecture.ts` |
| What a custom SahajCloud endpoint answers | a Zod schema in `lib/atlas/responses.ts` or `lib/content/responses.ts`, passed to `sahajCloudFetch*` | a response type written by hand, or a `typeof` guard per field at the read | `lib/content/responses.ts` |
| A track's length, a playback position or a clip's time as text | `formatDuration`, and `secondsToIsoDuration` for a `<time>` element's `dateTime` | `padStart` at the call site, or a second walk over hours, minutes and seconds | `lib/media/duration/index.ts` |

## A guide owns these

| Job | Guide |
| --- | --- |
| What a SahajCloud read sends and returns, a warning | [server/sahajcloud/AGENTS.md](../server/sahajcloud/AGENTS.md) |
| A record's fields, its conversion, a loader's return type | [lib/content/records/AGENTS.md](../lib/content/records/AGENTS.md) |
| A route, a per-request memo | [server/AGENTS.md](../server/AGENTS.md) |
| A browser-only library | [components/AGENTS.md](../components/AGENTS.md) |
| Where a schema lives | [rules/zod-validation.md](rules/zod-validation.md) |
| A component's level, an icon, a button | [rules/design-system.md](rules/design-system.md) |
| A component's props, its stories, which component a job takes | [component-rules.md](component-rules.md), [which-component.md](which-component.md) |
