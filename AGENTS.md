# AGENTS.md

Guidance for AI coding agents in this repository.

> `CLAUDE.md` is a symlink to this file for Claude Code compatibility, as beside each nested
> guide. Claude-specific features (hooks, skills, settings) stay in the `.claude/` folder.

It holds only facts that apply everywhere and that the code does not show. Rules for one part of
the tree, and steps for a procedure, load on demand — see [Where everything
lives](#where-everything-lives).

## The design is removed until the redesign

The site's design was removed ahead of a full redesign (sydevs/WeMeditateWeb#404, under the goal
sydevs/WeMeditateWeb#403). Until that lands:

- **A CMS page, the menu and the footer render as unstyled semantic HTML, by decision.** Do not
  style them, and do not bring a deleted component back: `PageTemplate`, `RichText`,
  `layouts/SiteMenu.tsx` and `RelatedContent` carry no design on purpose. A custom Page block
  with no entry in `blockConverters.tsx` renders nothing. `table-of-contents` has one, as plain
  links, because its anchors must match the heading ids (#266).
- **What still carries design** is the players, the audio and music components, the forms, the
  atlas page, and the atoms under them. A defect in one is fixed; none is redesigned.
  `MeditationPlayer`, `MeditationTemplate` and `pages/meditations/` were held unchanged beyond
  that, for the live preview above all, until the owner lifted it on 2026-12-17 (#403).
- The last commit with the full design is `b574d26`.

## Debugging: confirm with evidence before concluding

Pages render on the server from live PayloadCMS data, so source alone does not show the real
behavior. Confirm a root-cause hypothesis against the running system first: `curl` the preview for
the HTML it emits, query SahajCloud's REST API for which fields populate, and read the dev
server's `[PayloadCMS] <method> <url> → <status>` log for the query the SDK really sent. Where two
hypotheses fit, run the experiment.

Confirm through CI where local access is blocked; [local-environment](docs/local-environment.md)
tells a stale key from a missing role.

## Commands package.json does not show

```bash
# Validate the design Worker's config offline. Needs `pnpm storybook:build` first — the dry run
# reads the `build/` that step writes. No credential, no network.
pnpm check:wrangler

# What the component library says about a component, with no server running.
pnpm exec storybook tools docs list --no-attach
pnpm exec storybook tools docs show --id atoms-button --no-attach

# The lean gate before push: lint + typecheck + test:run (--full adds pnpm build).
# Not a skill: /workflow:finalize-pr runs it from `leanGate` in .claude/workflow.json.
.claude/skills/pr-prep/check.sh
```

## Environment Setup

[.env.example](.env.example) lists every variable, which side uses it, and where production's
value comes from.

**Note**: `PUBLIC__` means the browser can read the variable, not that the value is public.
`PUBLIC__MAPBOX_ACCESS_TOKEN` stays secret — restrict it by domain.

## Cloudflare Workers Deployment

The Worker holds no bindings and no persistent state.

**Its entry is [+server.ts](+server.ts), at the root.** It sits outside `server/`, so the rules
governing it load from nowhere by path: read [server/AGENTS.md](server/AGENTS.md) before editing
it, for the Sentry credential scrubber and the live-preview response headers it holds.

A second, assets-only Worker serves the Storybook component library, on `design.wemeditate.com`
(sydevs/SahajAtlasWeb#266) and every PR preview. Its
[wrangler.design.jsonc](wrangler.design.jsonc) is a filename wrangler does not auto-discover, so
`pnpm deploy` keeps resolving `wrangler.toml` and `pnpm check:wrangler` is what reads it in CI.
See [docs/cloudflare-previews-ci.md](docs/cloudflare-previews-ci.md).

Content reads are cached by the **Cloudflare edge in front of SahajCloud**, never by anything
here. [server/CACHING.md](server/CACHING.md) owns the figures and the guarantee — read it before
you add a read.

Keep browser-only libraries out of its bundle: [components/AGENTS.md](components/AGENTS.md).

## Repo-wide conventions

These apply whether or not the matching rule or skill is loaded.

- **The page route matches any depth and loses to every other route by `precedence`:**
  [pages/AGENTS.md](pages/AGENTS.md). A page's address is SahajCloud's `path`, not its slug.
- **Look a component up before you build or change UI**, and never pass a setting its entry does
  not list. `pnpm exec storybook tools docs list --no-attach` lists every atom, molecule and
  organism; `… docs show --id <id> --no-attach` gives one's description, props and usage examples.
  [docs/which-component.md](docs/which-component.md) says which one does which job, and
  [docs/component-rules.md](docs/component-rules.md) holds the rules for props and stories, copied
  from SahajAtlasWeb: change them there.
- **Never write a user-visible literal. Visible copy is SahajCloud-owned; screen-reader copy is
  ours.** Both are read through `useT()`. [eslint.config.js](eslint.config.js) holds the
  `no-restricted-syntax` rule and its ignores; a region that cannot be fixed yet names its blocker
  in the disable comment, never a bare one, and a tree that is not visitor copy at all joins the
  `ignores` instead. A language's own name, a brand name and a list
  separator are not translations: use `Intl.DisplayNames`, the platform's own label, and
  `Intl.ListFormat`.
  - **A string a visitor sees is declared in [lib/i18n/schema.json](lib/i18n/schema.json), in the
    same PR as the `t()` that reads it**. Its `description` is the only note a translator gets.
    `pnpm types:cms` does not reach this file, so a new key works the moment it is declared. A bot
    copies it to SahajCloud's `wm-web-translations` global on merge (sydevs/claude-workflow#335);
    never hand-edit that copy.
    - **A key nothing reads is removed from the declaration.** ⚠ SahajCloud's save drops a
      stored value for a key the schema no longer declares (sydevs/SahajCloud#1377), so a key
      whose wording is worth keeping takes a `HELD_DECLARED` entry in
      `tests/guards/translation-keys.test.ts` instead.
    - ⚠ **A rename that must keep its translations carries `"renamedFrom": "<old.key>"`** on the
      leaf. SahajCloud's boot reconcile reads `renamedFrom` and a plural key's object `default`
      (sydevs/SahajCloud#1324).
    - **Live wording is an editor's, in SahajCloud's admin.** The `default` here is only the floor
      `createT` renders where a locale has no value — reword it to move that floor, not what the
      site shows today.
  - **A string only a screen reader speaks** lives in [lib/i18n/a11y/](lib/i18n/a11y/a11y.ts), read
    as `t('<tab>.a11y.<key>')`. Add it to `en.json`, describe it in `context.json`, and
    machine-translate every other locale's file in the same PR; `a11y.test.ts` holds what each must
    carry. Translators never see these, and a string both seen and spoken stays in SahajCloud.
    - **A key nothing reads is deleted from `en.json`, `context.json` and every locale file**,
      which no upstream sweep covers. One read only on a branch in flight takes a `HELD` entry in
      `tests/guards/translation-keys.test.ts` instead, naming the work that lands it. That guard
      holds both directions, both homes.
- **A string composed in English is still an English string.** `` `Mute ${label.toLowerCase()}` ``
  builds a sentence only English builds that way. Take the finished label as a prop or a key.
- **An indexable content route builds its head in `+data.ts`, and that is its whole opt-in.** It
  builds one `SeoDocument` through [lib/seo/content-seo.ts](lib/seo/content-seo.ts), and a route
  that builds none publishes no URL claim, keeping the `embed` routes and the error page bare.
  **The generator is declared once**, in `pages/+config.ts`: vike-react's `headHtmlEnd` is global
  and cumulative, so a second declaration adds a second head to every page
  (`tests/guards/content-head.test.tsx`). **Never a head hook in a component**: the content
  templates are shared with the `embed` routes and the live preview.
  [lib/seo/hreflang.ts](lib/seo/hreflang.ts) owns which locales a URL advertises,
  `availableLocales` filtering that set rather than being it.
- **One geometry for the embedded player**, in
  [lib/media/embed-player.ts](lib/media/embed-player.ts); `documentEmbedHref` in
  [lib/urls/document-routes.ts](lib/urls/document-routes.ts) owns which URL it points at.
- **How a URL is spelled lives in [lib/urls/urls.ts](lib/urls/urls.ts), not in a consumer.** Never
  restate one of its rules at a call site. **An absolute URL for one of our own pages is
  `absoluteHref`**, not an origin glued onto `localeHref`. A **scheme** is part of that spelling:
  any URL the site did not author itself passes one of the `isSafe*` gates there before it reaches
  an `href` or `window.location` — they are what stops a configured `javascript:` value running in
  our origin. One that reaches a CSS `url("…")` passes `cssUrl` instead. Each gate's
  header says which destination it serves. **The `Link` atom applies the `href` gate itself**, so a
  call site adds nothing, and
  `tests/guards/bare-anchors.test.ts` keeps every `<a>` inside the atom, its allowlist the whole
  exception list.

  **One exception, about what renders rather than about safety.** Where a refused URL must render
  **nothing**, the call site gates the value it also passes to `Link`: the atom renders the words
  inert, and words inviting a click that goes nowhere are worse than no element.

  An **absolute URL on our own origin** is ours to spell, so `Link` passes it through untouched by
  design (#124). Upstream canonicals arrive this way; `sitePathFromUrl` turns one back into a site
  path.
- **`/index` is routing-internal, never a URL.** Every target goes through
  `normalizeContentPath`, and a request spelling `/index` itself 301s to its locale's home page.
- **Two hooks write `pageContext.locale`, and only these two.** `pages/+onBeforeRoute.ts` sets it
  wherever routing runs; `pages/+onCreatePageContext.server.ts` covers the one path where routing
  never happens, a thrown `render(<status>)`, and only when `locale` is still absent. Never guard a
  consumer against an undefined locale; the type says `Locale` and those two make it true.
- **UI must be mobile-first and meet WCAG 2.1 AA:** [design-system](docs/rules/design-system.md).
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
    line pays rent once a caller imports through the barrel, and a caller outside the level has no
    other way in ([components/AGENTS.md](components/AGENTS.md)). Land the component and its caller
    together, and add the `Props` re-export only once something outside the file reads it.
- **Test a batch edit on one file before running it everywhere.** Pipe the substitution through
  `diff` against a single file, and run `perl -i` on the full set only once that output is right.
- **Never stop a Chrome debugging process (port 9222), or any process you did not start.** Other
  Claude instances may share it.
- **Mapbox is the preferred mapping provider.**
- **The backend is called SahajCloud, not "the CMS"**, in files, symbols and prose.
  `PayloadCMS` and `@payloadcms/sdk` name the product instead, and the
  `[PayloadCMS] <method> <url> → <status>` log prefix stays. Three modules keep a name that is
  neither, naming the product's field shapes (`lib/content/payload-relationships.ts`), the
  editor's blocks (`lib/content/blocks.ts`), or paths on **our own** site
  (`lib/urls/document-routes.ts`).
- **A record's type is a `Pick` of the generated one, in `lib/content/records/`**, tied to the
  `select` that reads it. Never import the whole record, write its shape by hand, or declare an
  interface for what a `+data.ts` returns. Read
  [lib/content/records/AGENTS.md](lib/content/records/AGENTS.md) before you add a type, a field or
  a converter.
- **`@payloadcms/live-preview-react` is pinned exact, to SahajCloud's own `payload` version, not
  the newest published one.** Its semantics are the producer's rather than a standard's: it merges
  a `postMessage` SahajCloud mints, and a caret would let a fresh resolve carry the transport
  ahead of the CMS (#222 did; #248 restored the pin). Move it when SahajCloud moves, in one bump
  with the rest of the `@payloadcms/*` family and `qs-esm`, which must stay the copy the SDK
  resolves, and **move `.node-version` too where the new
  `engines` floor demands it**. `tests/guards/payload-pins.test.ts` holds the pin and the family,
  never which version, and SahajAtlasWeb's `docs/rules/data-layer.md` states the same rule for the
  other consumer.
- **`public/` is shipped by both builds, so nothing site-wide goes in it.** A `robots.txt`,
  `_headers` or `_redirects` there applies to the app and the component library alike, which is why
  the library's crawler refusal lives in `.storybook/static/`
  ([docs/cloudflare-previews-ci.md](docs/cloudflare-previews-ci.md)) and a site-wide document is a
  route instead ([server/routes/sitemap.xml/route.ts](server/routes/sitemap.xml/route.ts)).

## PR Workflow (3 Phases)

Three phases, to batch CI runs: every push re-triggers the `gate` and `smoke` jobs and both
Cloudflare preview builds.

1. **Start.** `/workflow:start-change` for a small change, a ticket or a bug,
   `/workflow:start-feature` for anything larger, `/workflow:continue-pr` for an open PR. Each shows
   you the change running, then hands off to `/workflow:finalize-pr`.
2. **Adjust.** Commit each change locally, unasked, and push them together in step 3. A visible
   change is pushed only once the person has approved it. The user can say "hold off" to pause it.
3. **Finalize.** `/workflow:finalize-pr` ships the batch as one push.

None of them waits for CI. Skills come from the **`workflow` plugin** (`sydevs/claude-workflow`), so
each exists in one place with no parity spec to sync.

**Commit and PR conventions**: Conventional Commits, with a scope already in
`git log --oneline -50`. Do not invent a new one.

## Where everything lives

Path-scoped and procedural guidance loads on demand, from four places.

**Path-scoped rules** — `ls docs/rules/` for the inventory. Claude Code injects one when it reads
a file matching the rule's `paths:` frontmatter; a rule with no `paths:` loads in every
session. `.claude/rules/` holds only symlinks to the `docs/rules/` bodies, and Claude
Code cites the `docs/rules/` target.

This indirection is deliberate. Claude Code's Protected Paths guard requires interactive approval
for any write under `.claude/`, ahead of `permissions.allow`, so a rule body stored there would
stall an unattended run that tries to update it. **Do not move a rule body back into `.claude/`.**

**Nested guides** are an `AGENTS.md` with a `CLAUDE.md` symlink beside it, scoped by the folder
it sits in and read by Codex and Cursor as well as Claude Code. Run
`find . -name AGENTS.md -not -path './node_modules/*'` for the inventory.

**Skills** are the `workflow` plugin's multi-step procedures, loaded when the model judges one
relevant. This repo declares none of its own: `.claude/skills/` holds only `pr-prep/check.sh`, the
lean gate's script.

**Reference docs** are long-form: [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md),
[design-tokens.md](docs/design-tokens.md) (the redesign's tokens, fonts and icons),
[STORYBOOK.md](docs/STORYBOOK.md), [MCP_USAGE.md](docs/MCP_USAGE.md),
[docs/cloudflare-previews-ci.md](docs/cloudflare-previews-ci.md),
[docs/local-environment.md](docs/local-environment.md) and [docs/stack.md](docs/stack.md), the
job-to-tool table the loop's ladder and scout read (sydevs/claude-workflow#372). Read one when a
rule or skill cites it.

⚠ These stay **plain links, never `@`-imports**. The first three once headed this file that way,
and because Claude Code's `@` syntax pulls in the whole target, it cost every session 3,256 lines
nobody had asked for.
