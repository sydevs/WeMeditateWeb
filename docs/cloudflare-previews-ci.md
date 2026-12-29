---
description: CI workflow, the two Cloudflare preview deployments, and the preview smoke tests.
globs:
  - ".github/**"
  - "scripts/**"
  - "tests/smoke/**"
alwaysApply: false
---

# CI and Cloudflare preview smoke tests

CI runs on every PR through [.github/workflows/ci.yml](../.github/workflows/ci.yml):

- **A change nothing builds or tests reads takes a light lane**, and reports green having run
  no check. Both jobs classify the change with sydevs/claude-workflow's `change-scope` action;
  `LIGHT_PATHS` in `ci.yml` is what decides, and says what it covers. (why: sydevs/claude-workflow
  [docs/why.md](https://github.com/sydevs/claude-workflow/blob/main/docs/why.md#a-docs-only-change-takes-the-light-lane))
- **`gate`** — runs `pnpm lint` (ESLint, then `prettier --check .`), `pnpm knip` (unused
  files, exports and dependencies), `pnpm typecheck`, and
  `pnpm test:run` (unit tests only — `vitest.config.ts` excludes the smoke specs), then writes the
  accessibility results to the job summary, then `pnpm storybook:build`, the two library checks
  (`pnpm check:docs`, `pnpm check:usage` — [STORYBOOK.md](STORYBOOK.md)) and `pnpm check:wrangler`.
  **The accessibility gate is one of those unit specs** —
  [tests/a11y/page-types.test.tsx](../tests/a11y/page-types.test.tsx) runs
  `axe-core` over every page type and fails on any finding, so it blocks a change the way any
  spec does. It is here rather than in `smoke` because `Smoke (web)` skips silently when no
  preview is discoverable, and a check that can skip cannot stop a change. `scripts/a11y-summary.mjs`
  only reports: it runs on a red test step too, because the per-page counts are what a reviewer
  needs most then. The last is a `wrangler deploy --dry-run` over
  [wrangler.design.jsonc](../wrangler.design.jsonc): nothing else in this repo reads that file,
  so without it a typo or an `assets.directory` that drifts from what `storybook:build` writes
  would surface only in a Cloudflare build log, on `main`. It must follow `storybook:build`, which writes
  the `build/` the dry run reads, and it needs no credential and no network.
- **`smoke`** — a 2-target matrix that fetch-tests the deployed Cloudflare previews. CI runs no
  production build of the app. Cloudflare builds the previews itself.

## Two Cloudflare previews per PR

The repo connects to two Cloudflare projects, distinguished by URL host. Neither produces a
GitHub deployment or commit status. The preview URL appears in two places: the
`cloudflare-workers-and-pages[bot]` PR comment, and the check run Workers Builds posts on the
commit for each Worker, named `Workers Builds: <worker>`. That check run's `output.summary`
carries `Preview URL: https://<version>-<worker>.<acct>.workers.dev`, the address of that
commit's own build, so it is the fallback discovery reaches when the comment still names an
earlier commit. Its `details_url` is only the `dash.cloudflare.com` build page. Deployments and
commit statuses stay wired as fallbacks that have never yet yielded a URL here.

⚠ The storybook preview is the `wemeditate-design` Worker. Discovery accepts a `workers.dev` host and
nothing else, because a PR opened before 2026-11-02 still carries a `wemeditate-design` **Pages**
comment: it matched `CF_PROJECT_MATCH` by project name, came first, and its `wm-design.pages.dev`
host no longer resolves (#184). Such a PR gets no Workers comment for that Worker either —
Cloudflare comments only from its Git integration's own lifetime — so once the whole discovery
window has named nothing, discovery spells the Worker's branch host itself:
`<branch-slug>-<worker>.<account>.workers.dev`, taking the account subdomain from whatever other
preview the PR does carry. It waits out that window first because the branch alias tracks the
branch's latest successful build rather than this commit, so running it earlier would hand the
specs the previous build while this commit's own was still deploying. The address still has to
answer before it reaches the specs. Read the `selected …` and `skipping …` lines the step prints.

⚠ **A comment is only accepted while it names the commit under test.** Cloudflare rewrites one
comment per Worker in place, so between a push and that build finishing the comment still carries
the previous commit's address, and discovery used to take it — the smoke lane then measured the
build before the one on trial, reporting failures for routes the commit adds and missing what it
broke (#282). Discovery now reads the comment's `Latest Commit` cell and keeps polling until it
matches `PR_HEAD_SHA`. The other sources are keyed on the SHA already; the derived branch host is
not, which is a second reason it runs only after the window closes.

⚠ **The derived branch host is spelled only when this commit's own build deployed.** It is the
same hazard's other half: a build that did not succeed deployed nothing, so the alias keeps
answering with the branch's last *successful* build — a different tree. Discovery took it on #293
at `d3d8ec5`, and the web specs reported a failure the commit under test had not caused.
Cloudflare posting no build check at all is the #184 case the derivation exists for, so that one
still spells the address; `tests/guards/preview-discovery.test.ts` holds every other state's
verdict. `Smoke (web)` then stays green with no preview measured, and a `wemeditate-design` build
that does not deploy reddens `Smoke (storybook)` in place of measuring the build before it.

| Target | Platform | URL host | Match substring | Config |
| --- | --- | --- | --- | --- |
| web | Workers Builds | `…-wemeditate-web.<acct>.workers.dev` | `wemeditate-web` | [wrangler.toml](../wrangler.toml) |
| storybook | Workers Builds | `…-wemeditate-design.<acct>.workers.dev` | `wemeditate-design` | [wrangler.design.jsonc](../wrangler.design.jsonc) |

⚠ A Workers preview host carries the **Worker's own name**, and the match is a plain substring
over it. So renaming the `wemeditate-design` Worker means editing `CF_PROJECT_MATCH` in
[ci.yml](../.github/workflows/ci.yml) and `EXCLUDE` in
[the discovery script](../scripts/get-cloudflare-preview-url.mjs) in the same commit.

## The Storybook preview builds only when the library changes

Both of the `wemeditate-design` Worker's **Builds triggers** — `main`, and every other branch —
carry these path rules, set through the Cloudflare API on 2026-11-02 (sydevs/SahajAtlasWeb#266).

- **Include:** `components/*`, `hooks/*`, `lib/*`, `layouts/*`, `assets/*`, `public/*`,
  `types/*`, `server/cms-types*`, `server/error-utils*`, `.ladle/*`, `.storybook/*`,
  `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, `.node-version`

  The Storybook build bundles nothing from `server/` (ESLint refuses the import, and
  `tests/guards/storybook-watch-paths.test.ts` checks the bundle), so `WATCH` names no `server/`
  path, and it names no `.ladle/` either, which no longer exists. Those three trigger entries can
  be dropped: `server/cms-types*` and `.ladle/*` match no file, and `server/error-utils*` only
  builds a preview no lane reads. They are edited in the Cloudflare dashboard, not in this repo,
  and a stale entry there costs one unread build at most.
- **Exclude:** `*.test.ts`, `*.test.tsx`, `*.spec.ts`, `*.md`
- **Preview branches:** every branch except `main`. ⚠ The API refuses `gh-readonly-queue/*` with
  `12002 Invalid request body` — a branch rule takes only a literal name or a lone `*` — so
  merge-queue branches build a preview nothing reads, accepted in sydevs/SahajAtlasWeb#266.

Cloudflare evaluates them per push, and `*` crosses `/`, so a push touching none of them gets no
library preview. `Smoke (storybook)` already checks the same paths first: the files
changed since the push's `before` SHA (or since the PR base, on open). It skips discovery when
none match, instead of waiting out the 12-minute discovery timeout.

[which-component.md](which-component.md) is the one file the library draws from outside them, and
Markdown is excluded: a change to it alone reaches the published library with the next build.

⚠ The list lives in **three** places: the Cloudflare build trigger, `WATCH`/`IGNORE` in
[ci.yml](../.github/workflows/ci.yml), and the lists above. Change all three together. If the CI
list is wider, `Smoke (storybook)` reddens for a preview that was never going to come. If it is
narrower, a preview that does exist goes untested.

## Workers Builds still calls the build `pnpm ladle:build`

The `wemeditate-design` Worker's build command is set in the Cloudflare dashboard, not in this
repo, and it is one value for `main` and for every branch. It reads `pnpm ladle:build`, the name
the library's build had under Ladle. So `package.json` keeps `ladle:build` as an alias of
`pnpm storybook:build`: without it every design build fails, on `main` and on each open pull
request, and nothing but a Cloudflare build log says so.
[tests/guards/storybook-build-alias.test.ts](../tests/guards/storybook-build-alias.test.ts) pins
the alias, since `package.json` cannot carry a comment saying why it is there.

Once the dashboard's command reads `pnpm storybook:build`, and no open pull request still builds
from a commit without that script, delete the alias and its guard together.

## The ruleset still requires a check named `Smoke (ladle)`

The `Protect Main Branch` ruleset names its required checks by their exact text, and it is one
list for every pull request. It reads `Smoke (ladle)`, the library leg's name under Ladle. That leg
now reports as `Smoke (storybook)`, and a required check nothing reports leaves a pull request
waiting forever: GitHub shows it as expected, and the loop's merge gate reads it as queued. So
`ci.yml` carries a `smoke-alias` job, which reports the smoke legs' result as `Smoke (ladle)`.

Both names are reported, so the ruleset can change at any time: replace `Smoke (ladle)` with
`Smoke (storybook)` there, merge `main` into the open pull requests, then delete the job. A ruleset
edit is the owner's to approve.

## A missing storybook preview is red, not green

`Smoke (storybook)` fails when discovery finds no preview on a same-repo pull request. Before #184
it passed, having tested nothing — the smoke step was the job's last and was gated on a non-empty
URL. Three cases stay green, and the "Report a missing storybook preview" step in
[ci.yml](../.github/workflows/ci.yml) says why each one is quiet: nothing was built, the merge
queue publishes no preview, or the PR is from a fork. The green path names the address it read in
the step summary, so a pass always says which preview it tested.

`Smoke (web)` keeps the silent skip on purpose. The `wemeditate-web` Worker's own
Builds-trigger branch filters are not readable from this repo, so reddening that leg could block
PRs for a cause nothing here can observe. sydevs/SahajCloud#903 replaces the discovery for both.

Both legs end with a "Smoke results" step that copies vitest's own passed, failed, skipped and todo
counts into the job summary (`scripts/smoke-skip-summary.mjs`) and warns when nothing asserted. A
spec skips itself with `ctx.skip` when it has no `SAHAJCLOUD_API_KEY` or no discoverable content,
and vitest counts that as a pass, so the warning is the only sign that the leg asserted nothing.
The step runs on pull requests only — the merge queue publishes no preview, so there is nothing
there to count.

## The playground refuses crawlers, and answers cross-origin

Two files in the build output carry the refusal —
[.storybook/static/robots.txt](../.storybook/static/robots.txt) and
[.storybook/static/_headers](../.storybook/static/_headers), which Cloudflare reads and
`staticDirs` in [.storybook/main.ts](../.storybook/main.ts) copies to the output root.
`robots.txt` carries the policy, and the reason a `<meta robots>` is not a third signal.

`_headers` also sets `Access-Control-Allow-Origin: *`, which Pages supplied by default and
Workers does not — sydevs/SahajCloud#913 reads these assets cross-origin. ⚠ It stays on the one
`/*` rule: both platforms apply every matching rule and comma-join a repeated value, so a second
rule would serve the invalid `*, *`. `tests/guards/storybook-crawler-refusal.test.ts` counts them.
Workers reads `_headers` and `robots.txt` from the assets directory but **ignores** `_redirects`;
`assets.not_found_handling` in [wrangler.design.jsonc](../wrangler.design.jsonc) is its whole
equivalent.

They ship from `.storybook/static/` rather than `public/`, which the app's build copies too: a
`Disallow: /` there would answer on wemeditate.com. The app builds its own per-host refusal in
[server/routes/sitemap.xml/sitemap.ts](../server/routes/sitemap.xml/sitemap.ts), where `*.pages.dev` and `*.workers.dev` are already
named as hosts that must never be indexed.

**The app does carry a `<meta robots>`, and that is not a contradiction.** Every content route
reads the same `isCanonicalOrigin` and says `noindex` off the real site
([lib/seo/content-seo.ts](../lib/seo/content-seo.ts)), because a crawler can reach a preview URL without
ever fetching `robots.txt` — from a pasted link, or a referrer log. The playground has no such
per-page head to put one in, which is what the line above is about.

⚠ Storybook copies nothing it is not told to. `staticDirs` names both `public/`, for the fonts,
and `.storybook/static/`; drop the second and the playground silently becomes indexable again.
The guard above holds both entries.

## Pieces

- [scripts/get-cloudflare-preview-url.mjs](../scripts/get-cloudflare-preview-url.mjs) finds the
  preview URL through the GitHub API (PR comment, then commit statuses, then check-runs, then
  deployments), and derives the target's own branch host only when none of those named one and
  the target's own build deployed this commit.
  `CF_PROJECT_MATCH` selects the target, and both CI legs set one; the derivation also reads it
  as the Worker's exact name. Without it — a local or ad-hoc run — the script instead excludes
  the component library (`wemeditate-design`), so that `EXCLUDE` list never applies in CI. It reports what it found and never judges it — the caller decides whether an
  empty URL is a failure. It treats any HTTP response as "reachable," so a 500 is caught by the smoke specs,
  not by discovery.
- [tests/smoke/web/](../tests/smoke/web/) holds fetch-based specs for the Vike app: the homepage
  and its content, a SahajCloud page, a non-English locale, the `/en` → `/` redirect, the 404
  page, and a meditation in full and embed form. Run with `pnpm test:smoke` and `PREVIEW_URL` set.
- [tests/smoke/storybook/](../tests/smoke/storybook/) holds fetch-based Storybook specs: the app
  shell, a non-empty `/index.json` story index with no section but the four the folders give,
  the component record an agent reads, and the crawler refusal above — the `noindex` header and a
  `robots.txt` that is not the app shell. The static build needs no Playwright. Run with
  `pnpm test:smoke:storybook`.
- `discoverFromSahajCloud()` in `tests/smoke/_helpers/preview.ts` queries production SahajCloud
  (needs the `SAHAJCLOUD_API_KEY` Actions secret) to pick a real page or meditation, and to read
  `wm-web-config.availableLocales`. Without that secret, the specs call `ctx.skip`.

## Conventions the web specs rely on

Each fact below matches the deployed Worker's real behavior.

- A locale root has no trailing slash: `/es/` redirects (301) to `/es`.
- Only a locale in `wm-web-config.availableLocales` resolves. Any other prefix returns 404, so the
  non-English spec picks its locale from that field rather than hardcoding one — a spec pinned to
  `/es` would report an editor's config change as a broken deploy.
- The router strips the default locale: `/en` redirects (301) to `/`.
- `/index` is the router's own spelling of the home page, never a URL. A request for it
  redirects (301) to `/`, and `/<locale>/index` to `/<locale>`.
- `/map/world` is the world list spelled out, never a URL here. It redirects (301) to `/map`,
  keeping the query, and `/<locale>/map/world` to `/<locale>/map`.
- `/<locale>/map` answers in every locale SahajCloud defines, offered by the site or not, because
  SahajCloud links a language no owning site has a page in to it (sydevs/SahajAtlasWeb#667). Every
  other route 404s a locale the site does not offer.
- An unknown path returns 404 and renders the ErrorFallback title "Content Not Found" — not "Page
  Not Found". The spec reads that title from `lib/i18n/schema.json` rather than duplicating it,
  so rewording it there cannot leave the markers matching nothing.
