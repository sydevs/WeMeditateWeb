# AGENTS.md

This file gives AI coding agents guidance for this repository.

> `CLAUDE.md` is a symlink to this file for Claude Code compatibility, as beside each nested
> guide. Claude-specific features (hooks, skills, settings) stay in the `.claude/` folder.

This guide stays short on purpose. It states only facts that apply everywhere and that the code
does not show directly. Rules for one part of the tree, or steps for a procedure, load on demand
from a rule or a skill. See [Where everything lives](#where-everything-lives).

## Debugging: confirm with evidence before concluding

Pages here render on the server from live PayloadCMS data. Source code alone often does not show
the real behavior. Before you form or act on a root-cause hypothesis, do this:

- **Fetch the real output.** Use `curl` on the deployed preview. Confirm the actual HTML (`<h1>`,
  nav `href` values, error markers) instead of guessing what renders.
- **Query SahajCloud directly.** Call the REST API to see which fields populate. Confirm whether a
  relationship returns a populated object or a bare id before you blame the query or the code.
- **Read the request, not only the response.** The dev server logs
  `[PayloadCMS] GET <url> → <status>`. Use this log to confirm the exact query string and status
  code the SDK sent.
- **When local access is blocked, confirm in CI instead.** A local **403** usually means the
  `.env.local` key is stale. The atlas endpoints are the exception: they 403 locally even with a
  valid key, because the local client lacks the `sahaj-atlas-client` role. `GET /api/clients/me`
  tells the two apart. See [local-environment](docs/local-environment.md). Then confirm against
  the deployed preview through CI.
- **Run an experiment to settle competing hypotheses.** When two hypotheses seem possible (for
  example, "the query is wrong" vs "the data is unpublished"), test query variants against the
  real API. Do not argue from the code alone.

In past sessions, confident hypotheses were often wrong until confirmed against real data. Prefer a
quick experiment over reasoning from source code alone.

## Commands package.json does not show

```bash
# Validate the design Worker's config offline. Needs `pnpm ladle:build` first — the dry run
# reads the `build/` that step writes. No credential, no network.
pnpm check:wrangler

# The lean gate before push: lint + typecheck + test:run (--full adds pnpm build).
# Not a skill: /finalize-pr runs it from `leanGate` in .claude/workflow.json.
.claude/skills/pr-prep/check.sh
```

## Environment Setup

[.env.example](.env.example) lists every variable. It states which side uses each variable and
where production's value comes from. Read that file instead of a second copy here.

**Note**: `PUBLIC__` means the browser can read the variable. It does not mean the value is
public. Tokens like `PUBLIC__MAPBOX_ACCESS_TOKEN` stay secret. Restrict them by domain.

## Cloudflare Workers Deployment

The Worker holds no bindings and no persistent state.

A second, assets-only Worker is configured here for the Ladle playground
(`design.wemeditate.com`), in [wrangler.design.jsonc](wrangler.design.jsonc) — a filename
wrangler does not auto-discover, so `pnpm deploy` keeps resolving `wrangler.toml`.
`pnpm check:wrangler` is what reads the design config in CI. That Worker serves every PR preview,
and `design.wemeditate.com` as a Workers Custom Domain (sydevs/SahajAtlasWeb#266). See
[docs/cloudflare-previews-ci.md](docs/cloudflare-previews-ci.md).

Content reads are cached by the **Cloudflare edge in front of SahajCloud**. Its TTL is the
guarantee; a `Cache-Tag` purge on write may shorten it but never promises to. Nothing in this repo
caches them. Read [server/CACHING.md](server/CACHING.md), which owns the figures, before you add a
read.

Keep browser-only libraries out of the Worker bundle: [components/AGENTS.md](components/AGENTS.md).

## Repo-wide conventions

These rules apply whether or not the matching rule file or skill is loaded.

- **A route-owned path needs a `[slug]` exclusion.** See [pages/AGENTS.md](pages/AGENTS.md).
- **Never write a user-visible literal. Visible copy is SahajCloud-owned; screen-reader copy is
  ours.** Both are read through `useT()`. A site that cannot be fixed yet carries an
  `eslint-disable no-restricted-syntax` region whose reason names the blocker — never a bare one.
  A tree that is not visitor copy at all joins that rule's `ignores` in
  [eslint.config.js](eslint.config.js) instead. A language's own name, a brand name, and a list
  separator are not translations: use `Intl.DisplayNames`, the platform's own label, and
  `Intl.ListFormat`.
  - **A string a visitor sees is declared in [lib/i18n/schema.json](lib/i18n/schema.json), in the
    same PR as the `t()` that reads it.** This repo owns that list: the key, its English
    `default`, and a `description` saying where the words appear, which is the only note a
    translator gets. `pnpm types:cms` does not reach it, so a new key works the moment it is
    declared. A bot copies the file to SahajCloud's `wm-web-translations` global on merge
    (sydevs/claude-workflow#335); never hand-edit the copy there.
    - **A key nothing reads is removed from the declaration.** SahajCloud leaves its stored words
      where they are, so re-declaring the key brings them back.
      `tests/guards/translation-keys.test.ts` holds both directions.
    - ⚠ **A rename that must keep its translations carries `"renamedFrom": "<old.key>"`** on the
      leaf. SahajCloud's boot reconcile reads `renamedFrom` and a plural key's object `default`
      (sydevs/SahajCloud#1324).
    - **Live wording is an editor's, in SahajCloud's admin.** The `default` here is the floor
      `createT` renders for a locale that has no value for the key — so reword it here only to
      change the floor, never to change what the site shows today.
  - **A string only a screen reader speaks** — an `aria-label`, an `sr-only` span, a live-region
    announcement — lives in [lib/i18n/a11y/](lib/i18n/a11y/a11y.ts) and is read as
    `t('<tab>.a11y.<key>')`. Add it to `en.json`, describe it in `context.json`, and machine-
    translate it into every other locale's file in the same PR; `a11y.test.ts` holds what a file
    must carry. SahajCloud declares no `a11y` key, and translators never see these. A string that
    is both seen and spoken stays in SahajCloud.
    - **A key nothing reads is deleted from `en.json`, `context.json` and every locale file**,
      because no sweep upstream covers these. `tests/guards/translation-keys.test.ts` holds that
      direction too, reading the key list off `context.json`. A key read only on a branch in
      flight takes a `HELD` entry in that guard instead, naming the work that lands it — and the
      guard fails the entry once that work merges.
- **A string composed in English is still an English string.** `` `Mute ${label.toLowerCase()}` ``
  and `` `Loading ${title.toLowerCase()}` `` build a sentence only English builds that way. Take
  the finished label as a prop or a key, never assemble one from a visible label.
- **An indexable content route builds its head in `+data.ts`, and that is its whole opt-in.** It
  builds one `SeoDocument` through [lib/seo/content-seo.ts](lib/seo/content-seo.ts), and a route that
  builds none publishes no URL claim, which keeps the `embed` routes and the error page bare.
  **The generator is declared once**, in `pages/+config.ts`: vike-react's `headHtmlEnd` is global
  as well as cumulative, so a second declaration adds a second copy of the whole head to every
  page; `tests/guards/content-head.test.tsx` holds that. **Never a head hook in a component**: the
  content templates are shared with the `embed` routes and the live preview. A URL advertises only
  the locales its own document is published in, and [lib/seo/hreflang.ts](lib/seo/hreflang.ts) owns that
  derivation wherever a URL is published. The site's `availableLocales` is a filter on that set,
  never the set itself.
- **A site-wide document is a route, because `public/` is shipped by both builds** (see below):
  [server/routes/sitemap.xml/route.ts](server/routes/sitemap.xml/route.ts).
- **One geometry for the embedded player.** [lib/media/embed-player.ts](lib/media/embed-player.ts) owns the
  iframe and its size for every surface that names one, and `documentEmbedHref` in
  [lib/urls/document-routes.ts](lib/urls/document-routes.ts) owns which URL it points at.
- **How a URL is spelled lives in [lib/urls/urls.ts](lib/urls/urls.ts), not in a consumer.** `Link`,
  `EmbedButton`, the language dropdown, the canonical and the `hreflang` cluster all read the same
  answer from there. Never restate one of these rules at a call site. **An absolute URL for one of
  our own pages is `absoluteHref`**, not an origin glued onto `localeHref`: the embed snippet and
  a content-index card's `ItemList` entry both need one, and it leaves an off-site URL alone.
  A **scheme** is part of that spelling: any URL the site did not author itself passes one of the
  `isSafe*` gates there before it reaches an `href` or `window.location` — they are what stops a
  configured `javascript:` value running in our origin. The destination picks the gate; each one's
  header says which.
  **The `Link` atom applies the `href` gate itself**, so an href reaching an anchor through `Link`,
  or through an atom that delegates to it, is already gated and the call site adds nothing.
  `tests/guards/bare-anchors.test.ts` keeps that true: no component may open an `<a>` outside the
  atom, and its allowlist is the whole exception list.

  **One exception, and it is about what renders, not about safety.** A call site gates a value it
  also passes to `Link` when a refused URL must render **nothing**: the atom renders the words
  inert, and words inviting a click that goes nowhere are worse than an absent element.

  An **absolute URL on our own origin** is ours to spell, so `Link` passes it through untouched by
  design (#124). Upstream canonicals arrive this way; `sitePathFromUrl` turns one back into a site
  path.
- **`/index` is routing-internal, never a URL.** A redirect target, a canonical and an `hreflang`
  href all go through `normalizeContentPath`, and a request spelling `/index` itself 301s to its
  locale's home page.
- **Two hooks write `pageContext.locale`, and only these two.** `pages/+onBeforeRoute.ts` sets it
  wherever routing runs. A thrown `render(<status>)` renders the error page from the pre-routing
  pageContext, so routing never happens there — `pages/+onCreatePageContext.server.ts` covers
  that one path, and only when `locale` is still absent. Never guard a consumer against an
  undefined locale; the type says `Locale` and those two make it true.
- **UI must be mobile-first and meet WCAG 2.1 AA.** See
  [design-system](docs/rules/design-system.md) for the full rules, including breakpoints and
  touch-target sizes.
- **`pnpm knip` runs in CI's `gate` job, beside `pnpm lint`.** It fails on a file nobody imports,
  an export nobody reads and a dependency nobody needs. Run it before you push: the lean gate
  does not. Answer a finding one of three ways: **delete** the code, **drop the `export`
  keyword** where the name is used only inside its own file, or add an **`ignore` entry in
  [knip.json](knip.json) with the reason beside it** — and only for a file this repo does not own,
  such as a `contractSync` copy from SahajCloud. The shape an `ignore` entry may take is held by
  `tests/guards/lint-scope.test.ts`.
  - **A module its own neighbouring `.test.ts` imports is never reported**, however dead it is
    everywhere else. The gate finds what nothing reaches, not what nothing uses.
  - **A component built but not yet rendered fails it, and that is the check working.** A barrel
    line pays rent once a caller imports through the barrel. Land the component and its caller
    together, and add the `Props` re-export only once something outside the file reads it.
    ⚠ The `component-development` skill still prescribes both lines unconditionally; it lives
    under `.claude/`, so correcting it needs an attended run.
- **Test a batch edit on one file before running it everywhere.** Pipe the substitution through
  `diff` against a single file first. Run `perl -i` on the full set only after you confirm the
  `diff` output.
- **Never stop a Chrome debugging process (port 9222), or any process you did not start.** Other
  Claude instances may share this Chrome debugging session.
- **Mapbox is the preferred mapping provider for this project.**
- **The backend is called SahajCloud, not "the CMS".** Files, symbols and prose spell it
  `SahajCloud` / `sahajCloud`. `PayloadCMS` and `@payloadcms/sdk` name the product instead, and the
  `[PayloadCMS] <method> <url> → <status>` log prefix stays as it is. Three modules keep a name
  that is neither: `lib/content/payload-relationships.ts` describes the product's field shapes,
  `lib/content/blocks.ts` the upstream editor's block shapes, and `lib/urls/document-routes.ts` paths
  on **our own** site — `documentHref` resolves one, so it is not `sahajCloudHref`.
- **`@payloadcms/live-preview-react` is pinned exact, and the version it is pinned to is
  SahajCloud's own `payload` version, not the newest published one.** It is the one dependency
  whose semantics are the producer's rather than a standard's: it merges a `postMessage`
  SahajCloud mints, and `lib/live-preview/document.tsx` hands it the whole transport. A caret
  would let a fresh resolve carry it ahead of the CMS (#222 did; #248 restored the pin). Move it
  when SahajCloud moves, in the same bump as `@payloadcms/live-preview`,
  `@payloadcms/richtext-lexical` and `@payloadcms/sdk`.
  `tests/guards/payload-pins.test.ts` holds the exact pin, the one version across the family, and
  why a split bump carries the transport ahead of the CMS — never which version. **A bump moves
  `.node-version` too where the new `engines` floor demands it**, as 3.94.2 did.
  SahajAtlasWeb's `docs/rules/data-layer.md` states the same rule for the other consumer.
- **`public/` is shipped by both builds, so nothing site-wide goes in it.** The Vike app's build
  and the Ladle build each copy it, so a `robots.txt`, `_headers` or `_redirects` there applies to
  the app and the playground alike. The playground's crawler refusal lives in `.ladle/static/`
  for that reason — see [docs/cloudflare-previews-ci.md](docs/cloudflare-previews-ci.md).

## PR Workflow (3 Phases)

PRs move through three phases. The point is to batch CI runs. Do not push on every small change,
because each push re-triggers the `gate` and `smoke` jobs and both Cloudflare preview builds.

1. **Implement.** `/implement-ticket <n>` takes a ticket through this sequence: plan, branch,
   implement and test, then the lean local gate. It then hands off to `/finalize-pr`, which pushes
   and opens the PR. Neither skill waits for CI.
2. **Adjust.** While you work on an **open PR** — follow-up tweaks after `/implement-ticket`, or
   any later change on the PR branch — commit each change locally as you go. Do not push during
   this phase. Batching avoids a CI re-run on every small tweak.

   This phase overrides the usual "commit and push only when asked" default. During Adjust,
   commit follow-up changes locally without being asked, and never push them yourself. The user
   can still say "hold off" to pause the automatic committing.
3. **Finalize.** `/finalize-pr` ships the batch.

   Run `/finalize-pr` when the PR is ready for review or merge.

Skills come from the **`workflow` plugin** (`sydevs/claude-workflow`). Each skill exists in exactly
one place, so no parity spec needs syncing across repos.

**Commit and PR conventions**: Use Conventional Commits. Find the scopes in current use in
`git log --oneline -50`. Do not invent a new scope.

## Where everything lives

Path-scoped and procedural guidance does not live in this file. It loads on demand, from four
places.

**Path-scoped rules** (`.claude/rules/`) apply to one part of the tree. Claude Code injects a
rule when it reads a file matching the rule's `paths:` frontmatter, which is its scope. A rule with
no `paths:` loads in every session. The prose
text lives in `docs/rules/`. `.claude/rules/` holds only symlinks to those files, and Claude Code
cites the `docs/rules/` target.

This indirection is deliberate. Claude Code's Protected Paths guard requires interactive approval
for any write under `.claude/`, ahead of `permissions.allow`. A rule body stored there would
stall an unattended run that tries to update it. The same file under `docs/` stays freely
editable. **Do not move a rule body back into `.claude/`.**

| Rule | Covers |
| --- | --- |
| [code-comments](docs/rules/code-comments.md) | When a comment earns its place, and the comments never to delete. Synced from `claude-workflow`: edit the canonical block there |
| [design-system](docs/rules/design-system.md) | Atomic-design classification, mobile-first requirements, Icon/Button/Link/Divider patterns, refactoring to variants |
| [component-stories](docs/rules/component-stories.md) | Ladle story structure, utility components, standard section order |
| [testing](docs/rules/testing.md) | Vitest in `node` env, jsdom per file for interaction, SSR-string assertions, the `+`-prefix trap under `pages/` |
| [zod-validation](docs/rules/zod-validation.md) | Schema locations, Zod 4 syntax, which status codes Vike's `render()` accepts |
| [rest-api](docs/rules/rest-api.md) | Adding a query function, `pnpm types:cms`, API-key auth |
| [tailwind](docs/rules/tailwind.md) | v4 CSS-first `@theme` configuration, the `@source` scan set, fonts |

**Nested guides** are an `AGENTS.md` file with a `CLAUDE.md` symlink beside it. Its folder
location defines its scope, so it needs no frontmatter. Codex and Cursor read it, as well as
Claude Code.

- [server/AGENTS.md](server/AGENTS.md) covers `server/**`: the route folders, the server-only
  boundary, the submission proxy and Sentry.
- [server/sahajcloud/AGENTS.md](server/sahajcloud/AGENTS.md) covers `server/sahajcloud/**`: the
  rules every SahajCloud read follows.
- [components/AGENTS.md](components/AGENTS.md) covers `components/**`: browser-only libraries.
- [pages/AGENTS.md](pages/AGENTS.md) covers `pages/**`: the `[slug]` matcher's exclusions.

**Skills** (`.claude/skills/`) are multi-step procedures. The model loads one when it judges the
skill relevant.

**Reference docs** are long-form. Read one when the rule or skill that cites it tells you to:

- [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) — component architecture, design tokens, accessibility
  standards, and implementation guidelines.
- [STORYBOOK.md](docs/STORYBOOK.md) — the story utility-component API, section order, and Ladle
  configuration.
- [MCP_USAGE.md](docs/MCP_USAGE.md) — MCP server usage notes, including the Playwright MCP's
  `evaluate` (takes a function and returns only serializable values).
- [docs/cloudflare-previews-ci.md](docs/cloudflare-previews-ci.md) — the CI workflow, the two
  Cloudflare previews (the web Worker and the Ladle playground), and the preview smoke tests.
- [docs/local-environment.md](docs/local-environment.md) — local SahajCloud key issues (a 403 is a
  stale key or a missing role, a 400 is a bad query) and `getWebConfig` caching.
- [docs/stack.md](docs/stack.md) — which package or house module does each job. Read by the
  loop's ladder and scout (sydevs/claude-workflow#372).

⚠ These links are **plain links, not `@`-imports**. `@DESIGN_SYSTEM.md`, `@STORYBOOK.md`, and
`@MCP_USAGE.md` used to head this file. Claude Code's `@` syntax imports the full target file, so
this pulled 3,256 extra lines into every session before anyone needed a word of them. Keep these
as plain links.
