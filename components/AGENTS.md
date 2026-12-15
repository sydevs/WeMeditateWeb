# Components (`components/`)

## A level is entered through its barrel

A file outside `components/<level>/` imports from `@/components/<level>`, never from a path inside
it. The barrel then lists exactly what the rest of the repo renders, and that is what makes it
predictable: `pnpm knip` fails a line no caller imports, and
[tests/guards/atomic-imports.test.ts](../tests/guards/atomic-imports.test.ts) fails an import that
goes around it. Drop either half and the barrel drifts back into a list of whatever someone
happened to import through it (#430).

Inside a level, keep the relative path. A component reaching the barrel for a sibling would import
the file that imports it.

A story and a spec are exempt, as they are from the owned-package bans in
[eslint.config.js](../eslint.config.js): each reaches for the implementation its subject wraps. So
an atom only a story renders has no barrel line, and gains one with its first caller.

## Keep client-only heavy deps out of the Worker bundle

Load browser-only libraries (for example `@videojs/react` and the `@videojs/hlsjs-video` engine
it bundles, `@mapbox/search-js-react`) with **`ClientOnly` + `React.lazy` in a barrel**.
`local/no-import-in-effect` refuses the other spelling, an `import()` inside an effect: Vike's SSR
build bundles it into `dist/server` all the same.

This is about *browser-only* libraries, not about bundle size on its own. `FormBuilder` sits on
the RichText path that every page renders, and it still server-renders: its fields are worth more
than the `react-hook-form` and Turnstile weight they add to every route. Price the trade, and say
which side you took.

The pattern (see
[components/molecules/LocationSearch/index.tsx](molecules/LocationSearch/index.tsx)
and [components/molecules/VideoPlayer/index.tsx](molecules/VideoPlayer/index.tsx)):
the directory's `index.tsx` re-exports a wrapper. The wrapper renders
`<ClientOnly fallback={…}><LazyImpl/></ClientOnly>`, where
`LazyImpl = React.lazy(() => import('./Impl'))`. `ClientOnly` removes the children on the server
entirely, so the heavy implementation and its dependencies never enter the SSR graph.

After a change, confirm with `grep -rl <lib-internal-symbol> dist/server`. This command must find
nothing. The library should appear only as a code-split chunk under `dist/client`.

**An internal symbol, and never the package name.** `dist/server` carries Vite's client manifest,
so a lazily imported package's *paths* are in there by design — `@videojs/core`'s 55 locale chunks
put 330 hits on a bare `videojs` with none of its code present. `media-skin` and `HlsJsAdapter`
are the player's symbols; `Hls` alone also hits the meditation player's own `isHlsSource`.

**A stylesheet obeys the same rule, and `grep dist/server` cannot see it.** `VideoPlayer.tsx`
imports `@videojs/react/video/skin.css`, so the skin's ~80 KB rides the player's lazy chunk; a
page with no video loads none of it. Check that the matching way — `wc -c
dist/client/assets/static/layouts_tailwind-*.css` must not move when the player changes.

## What a visitor without JavaScript gets instead

Five components defer to the browser through `ClientOnly` + `React.lazy`, and
each one is a hole in the server's HTML. This table is what a reader checks
before adding a sixth, and what the accessibility walk-through
([docs/accessibility-walkthrough.md](../docs/accessibility-walkthrough.md))
reads for the "content everyone can reach" line. The rule above owns *why*
`ClientOnly` rather than a dynamic `import()`; this owns what the hole costs.

| Component | Deferred because | Without JavaScript |
| --- | --- | --- |
| [molecules/VideoPlayer](molecules/VideoPlayer/index.tsx) | Video.js and the hls.js engine it bundles need browser media APIs | The poster, at the player's own box and the full srcset ladder. The video itself is unreachable |
| [molecules/Lightbox](molecules/Lightbox/index.tsx) | `yet-another-react-lightbox` is browser-only | Nothing, and nothing is lost: it is an enlargement of an image already on the page |
| [molecules/EmbedButton](molecules/EmbedButton/index.tsx) | It reads `window.location.origin` and the Clipboard API | Nothing. It offers a snippet for embedding this page elsewhere, which is not the page's content |
| [molecules/LocationSearch](molecules/LocationSearch/index.tsx) | `@mapbox/search-js-react` needs `document` and `window` | Nothing — and **no page renders it today.** Only the `molecules` barrel and `.ladle/components.tsx` reach it. A page that adopts it owes a no-JavaScript path of its own, because an address field with nothing behind it is a dead end rather than a missing extra |
| [organisms/SubtleSystem](organisms/SubtleSystem/SubtleSystem.tsx) | Weight, not the browser: the drawing is ~325 KB of markup, and a static import would put it in the RichText chunk every page loads. Only the drawing defers — the previews and their links still server-render | An empty box at the drawing's size, so nothing moves when it lands; a chunk that fails to load leaves the same box. Without JavaScript the drawing never opened a preview, so what is lost is the picture, not a link |

A page's title, its body copy and its forms all server-render, so none of the
five is on that path. `FormBuilder` deliberately stays in the SSR graph for
exactly that reason — the rule above prices that trade.
