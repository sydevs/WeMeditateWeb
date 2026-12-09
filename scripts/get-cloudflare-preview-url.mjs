#!/usr/bin/env node
/**
 * Finds one of this repo's two Cloudflare preview URLs on the current pull
 * request, waits until it responds, and exports it as PREVIEW_URL for the
 * smoke specs (tests/smoke). See docs/cloudflare-previews-ci.md for why this
 * script is project-aware, where Cloudflare posts the URL, and the
 * HTTP-reachability trap.
 *
 * Env:
 *   GITHUB_TOKEN        - GitHub token (CI default)
 *   GITHUB_REPOSITORY   - "owner/repo" (CI default)
 *   PR_HEAD_SHA         - PR head commit SHA (github.event.pull_request.head.sha)
 *   PR_NUMBER           - PR number (github.event.pull_request.number).
 *                         Enables the primary PR-comment source.
 *   PR_HEAD_REF         - PR head branch (github.event.pull_request.head.ref).
 *                         Enables the derived-host source of last resort.
 *   CF_PROJECT_MATCH    - substring the target project or host must contain
 *                         (for example "wemeditate-web"). When unset, the
 *                         script accepts any non-Ladle preview.
 *   HEALTH_PATH         - health endpoint (default "/", since the app has no /api/health)
 *   DISCOVER_TIMEOUT_MS / HEALTH_TIMEOUT_MS / POLL_INTERVAL_MS - optional overrides
 *
 * Reports rather than judges: an empty `preview_url` and exit 0 when no matching
 * preview appears within the timeout, whether that is a forked PR without
 * permissions or a build that never happened. The caller decides which of those
 * is a failure — `ci.yml`'s "Report a missing ladle preview" step owns that call
 * (#184). Exits 1 only when a matching URL is found but never becomes healthy.
 * Writes `preview_url=<url>` to $GITHUB_OUTPUT and `PREVIEW_URL=<url>` to
 * $GITHUB_ENV.
 */
import { appendFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const GH_TOKEN = process.env.GITHUB_TOKEN
const REPO = process.env.GITHUB_REPOSITORY
const SHA = process.env.PR_HEAD_SHA
const PR_NUMBER = process.env.PR_NUMBER
const PR_HEAD_REF = process.env.PR_HEAD_REF
const CF_PROJECT_MATCH = process.env.CF_PROJECT_MATCH
const HEALTH_PATH = process.env.HEALTH_PATH || '/'

// Poll for the full build window only when a target project is set (a real
// build to wait for). Without CF_PROJECT_MATCH there is no named target, so
// check quickly and report none, instead of waiting 12 minutes. Both legs in
// ci.yml set it; this default covers a local or ad-hoc run.
const DISCOVER_TIMEOUT_MS =
  Number(process.env.DISCOVER_TIMEOUT_MS) || (CF_PROJECT_MATCH ? 12 * 60_000 : 30_000)
const HEALTH_TIMEOUT_MS = Number(process.env.HEALTH_TIMEOUT_MS) || 5 * 60_000
const POLL_INTERVAL_MS = Number(process.env.POLL_INTERVAL_MS) || 15_000

// The design-system (Ladle) Worker. It matters only to a run with no CF_PROJECT_MATCH, which takes
// the web app instead — in CI `matchesTarget` returns before it reads this list.
const EXCLUDE = ['wemeditate-design']
// Matches a Cloudflare preview origin at any subdomain depth. Workers only: both previews moved
// off Pages on 2026-11-02 (sydevs/SahajAtlasWeb#266), so a `pages.dev` host is a leftover that no
// longer resolves — and a pull request opened before that still carries the `wemeditate-design`
// Pages comment, which matched by project name, sorted ahead of the live Worker, and spent the
// job's five-minute reachability budget on a dead address (#184).
const PREVIEW_URL_RE = /https?:\/\/[a-z0-9.-]+\.workers\.dev/i

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const extractPreviewUrl = (text) => String(text ?? '').match(PREVIEW_URL_RE)?.[0] ?? null

/** Returns true when this candidate (project name and url) is the smoke-test target. */
function matchesTarget(project, url) {
  const hay = `${project ?? ''} ${url ?? ''}`.toLowerCase()
  if (CF_PROJECT_MATCH) return hay.includes(CF_PROJECT_MATCH.toLowerCase())
  return !EXCLUDE.some((x) => hay.includes(x))
}

/** Cloudflare's branch-preview slug: lowercase, each run of other characters one dash. */
const slugifyBranch = (ref) =>
  String(ref ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** The account subdomain of a `*.workers.dev` preview origin, or null if the host is not one. */
const accountSubdomain = (url) =>
  String(url ?? '').match(/^https?:\/\/[a-z0-9-]+\.([a-z0-9-]+)\.workers\.dev$/i)?.[1] ?? null

async function ghFetch(path) {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      Authorization: `Bearer ${GH_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'wemeditate-preview-discovery',
    },
  })
  if (!res.ok) throw new Error(`GitHub API ${path}: HTTP ${res.status}`)
  return res.json()
}

// 1. PR comments. The only surface that names the project, so this is the primary source.
// Anyone who can comment can post a workers.dev URL that matchesTarget accepts, and the smoke
// suite would then measure that host and report it green. Sources 2-4 read fields only an app
// with write access can set, so this is the one open surface. A Cloudflare rename degrades to
// those rather than failing, since comments are only the first source tried.
const PREVIEW_COMMENT_AUTHORS = ['cloudflare-workers-and-pages[bot]']

/**
 * Does this comment's deployment table name the commit under test?
 *
 * Cloudflare rewrites one comment per Worker in place, so between a push and that build
 * finishing it still names the previous commit — and the address beside it is that build's.
 * Discovery took it, and the smoke lane then measured the build before the one on trial: five
 * specs failed on routes the commit adds, while a head it emitted three times went unseen
 * (#282). Sources 2 to 4 are keyed on the SHA already; only this one and the derived branch
 * host are not.
 *
 * A comment naming no commit at all is still accepted. The column is Cloudflare's to rename,
 * and a wrong address is caught by the specs, where no address at all stops the lane.
 */
function namesCommit(body, sha) {
  if (!sha) return true
  // The short SHA is a cell of its own in the table. Every other hex run in the comment — the
  // account id, the build id — shares a cell with the link around it.
  const cells = [...String(body ?? '').matchAll(/\|\s*([0-9a-f]{7,40})\s*\|/gi)].map((m) =>
    m[1].toLowerCase(),
  )
  if (!cells.length) return true
  const head = sha.toLowerCase()
  return cells.some((cell) => head.startsWith(cell) || cell.startsWith(head))
}

async function fromPrComments() {
  if (!PR_NUMBER) return []
  const comments = await ghFetch(`/repos/${REPO}/issues/${PR_NUMBER}/comments?per_page=100`)
  const out = []
  for (const c of comments) {
    const url = extractPreviewUrl(c.body)
    if (!url) continue
    const author = c.user?.login ?? '?'
    if (!PREVIEW_COMMENT_AUTHORS.includes(author)) {
      console.error(`skipping ${url} [pr-comment(${author})] — not a preview bot`)
      continue
    }
    if (!namesCommit(c.body, SHA)) {
      console.error(`skipping ${url} [pr-comment(${author})] — names another commit, not ${SHA}`)
      continue
    }
    const project = (c.body || '').match(/Deploying\s+([a-z0-9._-]+)\s+with/i)?.[1] ?? null
    out.push({ project, url, source: `pr-comment(${author})` })
  }
  return out
}

// 2. GitHub deployments → statuses → environment_url (Workers-Builds-style setups).
async function fromDeployments() {
  const deployments = await ghFetch(`/repos/${REPO}/deployments?sha=${SHA}&per_page=100`)
  const out = []
  for (const d of deployments) {
    const statuses = await ghFetch(`/repos/${REPO}/deployments/${d.id}/statuses?per_page=100`)
    for (const s of statuses) {
      const url = extractPreviewUrl(s.environment_url) || extractPreviewUrl(s.target_url)
      if (url) out.push({ project: d.environment ?? null, url, source: 'deployment' })
    }
  }
  return out
}

// 3. Commit statuses → target_url / description.
async function fromCommitStatuses() {
  const statuses = await ghFetch(`/repos/${REPO}/commits/${SHA}/statuses?per_page=100`)
  return statuses
    .map((s) => extractPreviewUrl(s.target_url) || extractPreviewUrl(s.description))
    .filter(Boolean)
    .map((url) => ({ project: null, url, source: 'commit-status' }))
}

// 4. Check runs → output.{summary,text,title} / details_url (no project name here).
async function fetchCheckRuns() {
  const { check_runs: runs = [] } = await ghFetch(
    `/repos/${REPO}/commits/${SHA}/check-runs?per_page=100`,
  )
  return runs
}

function fromCheckRuns(runs) {
  const out = []
  for (const r of runs) {
    const url =
      extractPreviewUrl(r.output?.summary) ||
      extractPreviewUrl(r.output?.text) ||
      extractPreviewUrl(r.output?.title) ||
      extractPreviewUrl(r.details_url)
    if (url) out.push({ project: r.name ?? null, url, source: `check-run(${r.name ?? '?'})` })
  }
  return out
}

// Cloudflare's own build check for one Worker, named `Workers Builds: <worker>`. The Worker half
// is judged by `matchesTarget`, so a CF_PROJECT_MATCH spelled as a substring still finds it.
const BUILD_CHECK_PREFIX = 'Workers Builds:'

/**
 * May the branch alias stand in for this commit? Only when the target Worker's own build
 * succeeded, or Cloudflare posted none at all — the pull request source 5 exists for. A build
 * that ended any other way, or is still running when the window closes, deployed nothing, so the
 * alias keeps answering with the branch's last successful build. `null` runs are a check-runs
 * read that failed, and an unread build state is not a success.
 */
function targetBuildDeployed(runs) {
  if (!runs) return false
  const build = runs.find(
    (r) =>
      String(r.name ?? '').startsWith(BUILD_CHECK_PREFIX) && matchesTarget(r.name, r.details_url),
  )
  return !build || build.conclusion === 'success'
}

// 5. Last resort: spell the target's own branch host. Workers Builds names one
// `<branch-slug>-<worker>.<account>.workers.dev`, so any one preview found on this PR gives away
// the account subdomain, and CF_PROJECT_MATCH is the Worker's exact name in both ci.yml legs.
// Needed because Cloudflare posts no comment at all for the `wemeditate-design` Worker on a pull
// request older than its Git integration, which leaves the live preview in no source above.
// A wrong guess never reaches the specs: it has to answer first.
// shortcut: the branch alias tracks the branch's latest successful build rather than this
// commit, and no commit-level address is derivable — upgrade with sydevs/SahajCloud#903
function fromDerivedBranchHost(found, runs) {
  if (!CF_PROJECT_MATCH || !PR_HEAD_REF) return []
  // Without a successful build the alias is a different tree, whose specs fail on code this
  // commit never had (#375).
  if (!targetBuildDeployed(runs)) {
    console.error(
      `skipping the derived branch host — no successful ${CF_PROJECT_MATCH} build on ${SHA}`,
    )
    return []
  }
  const account = found.map((c) => accountSubdomain(c.url)).find(Boolean)
  const slug = slugifyBranch(PR_HEAD_REF)
  if (!account || !slug) return []
  return [
    {
      project: CF_PROJECT_MATCH,
      url: `https://${slug}-${CF_PROJECT_MATCH}.${account}.workers.dev`,
      source: 'derived-branch-host',
    },
  ]
}

async function discoverUrl({ derive = false } = {}) {
  const candidates = []
  for (const source of [fromPrComments, fromDeployments, fromCommitStatuses]) {
    try {
      candidates.push(...(await source()))
    } catch (err) {
      console.error(`discovery (${source.name}): ${err.message}`)
    }
  }
  // Read apart from the loop: source 5 judges the same runs, and a build that deployed nothing
  // leaves no URL among them to be a candidate.
  const runs = await fetchCheckRuns().catch((err) => {
    console.error(`discovery (fetchCheckRuns): ${err.message}`)
    return null
  })
  candidates.push(...fromCheckRuns(runs ?? []))
  if (derive) candidates.push(...fromDerivedBranchHost(candidates, runs))

  for (const c of candidates) {
    const label = `[${c.source}, project=${c.project ?? '?'}]`
    if (matchesTarget(c.project, c.url)) {
      console.error(`selected ${c.url} ${label}`)
      return c.url
    }
    console.error(`skipping ${c.url} ${label} — not the target project`)
  }
  return null
}

async function waitReachable(url) {
  const deadline = Date.now() + HEALTH_TIMEOUT_MS
  let attempt = 0
  while (Date.now() < deadline) {
    attempt++
    try {
      const res = await fetch(`${url}${HEALTH_PATH}`, { signal: AbortSignal.timeout(10_000) })
      // Any HTTP response counts as reachable, on purpose (see
      // docs/cloudflare-previews-ci.md). The smoke specs catch a 500, not discovery.
      console.error(`reachable (HTTP ${res.status}) after ${attempt} attempt(s)`)
      return true
    } catch (err) {
      console.error(`reachability attempt ${attempt}: ${err.message}`)
    }
    await sleep(POLL_INTERVAL_MS)
  }
  return false
}

function exportUrl(url) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `preview_url=${url}\n`)
  if (url && process.env.GITHUB_ENV) appendFileSync(process.env.GITHUB_ENV, `PREVIEW_URL=${url}\n`)
}

async function main() {
  if (!GH_TOKEN || !REPO || !SHA) {
    console.error('Missing GITHUB_TOKEN / GITHUB_REPOSITORY / PR_HEAD_SHA — skipping discovery.')
    exportUrl('')
    return
  }
  console.error(
    `discovery target: ${CF_PROJECT_MATCH ? `project~"${CF_PROJECT_MATCH}"` : `any preview except [${EXCLUDE.join(', ')}]`}`,
  )

  const deadline = Date.now() + DISCOVER_TIMEOUT_MS
  let url = null
  while (Date.now() < deadline) {
    url = await discoverUrl()
    if (url) break
    console.error('no matching Cloudflare preview on the PR yet...')
    await sleep(POLL_INTERVAL_MS)
  }

  // Only after the whole discovery window named nothing. The derived address is the branch
  // alias, so letting it run earlier would hand the specs the previous build while this
  // commit's own was still deploying.
  if (!url) url = await discoverUrl({ derive: true })

  if (!url) {
    console.error('No matching Cloudflare preview found within timeout — reporting none found.')
    exportUrl('')
    return
  }

  console.error(`preview URL: ${url}`)
  if (!(await waitReachable(url))) {
    console.error('Preview environment never became reachable.')
    process.exit(1)
  }
  exportUrl(url)
  console.log(url)
}

export {
  PREVIEW_URL_RE,
  extractPreviewUrl,
  matchesTarget,
  namesCommit,
  slugifyBranch,
  accountSubdomain,
  fromDerivedBranchHost,
  fromPrComments,
  discoverUrl,
  waitReachable,
  main,
}

// tests/guards/preview-discovery.test.ts imports the helpers above, so the work runs only for a
// direct `node scripts/get-cloudflare-preview-url.mjs`.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err)
    process.exit(1)
  })
}
