---
description: Local environment gotchas — SahajCloud API key (403 vs 400) and edge caching.
globs:
  - "**"
alwaysApply: false
---

# Local environment notes

## `SAHAJCLOUD_API_KEY`: 403 means a stale key, not an origin block

`.env.local`'s `SAHAJCLOUD_API_KEY` must be a valid production key. When local access fails:

- **403 Forbidden** on a SahajCloud read (the page 500s locally, and the dev log shows
  `[PayloadCMS] … → 403`) means the local key is stale or invalid. Refresh it. This is not an
  origin or IP block — the request reaches Payload's access control and fails there.
- A valid key returns **400** on a malformed query (a missing `select`, or `depth > 1` without
  `populate` — see [server/AGENTS.md](../server/AGENTS.md)). So 400 means authenticated but a bad
  query. 403 means not authenticated.
- The deployed Worker uses its own key, set in the Cloudflare dashboard, independent of
  `.env.local`. The deploy can serve SahajCloud content even while local access 403s. When the
  local key will not work, verify against the deployed preview through CI instead.

### The exception: a 403 that is not a stale key

`.env.local`'s key belongs to a different client record than production's, and that record holds
fewer roles.

| | production | local |
| --- | --- | --- |
| record | id 1, `We Meditate Web` | id 3, `We Meditate Web (LOCAL)` |
| roles | `wemeditate-web-client` + `sahaj-atlas-client` | `wemeditate-web-client` only |

So the atlas surface 403s locally by design, even with a valid key. `GET /api/atlas/seo`,
`/api/regions`, and `/api/events` all refuse. `/api/pages` returns 200 on the same key.
Verify which case applies with `GET /api/clients/me` — it returns the record and its roles —
before you rotate a key that is not the problem. Tracked in sydevs/WeMeditateWeb#62.

⚠ **The two `/api/atlas/*` reads no longer ask on this key at all** where `PUBLIC__SAHAJ_ATLAS_KEY`
is set: they sign with the widget service's key, which owns the atlas subtree (#443). So a local
`/map` that renders its server-side text is that key answering, not this record gaining a role. The
collection reads above keep the server key, so `/api/regions` and `/api/events` still refuse.

## The two site globals are edge-cached for 600 seconds

`getWebConfig()` and `getWebTranslations()` read `/api/globals/` through the Cloudflare cache in
front of SahajCloud, so an edit to the nav, the locale set, or any UI string appears on a deployed
preview within 600s — sooner, since SahajCloud purges the tag on write (SahajCloud#710). It is not
stale code. Wait out the window before you go looking for a bug.

Locally the subrequest goes to whatever `PUBLIC__SAHAJCLOUD_URL` names, so a local SahajCloud is
never edge-cached at all. That difference is why a change looks instant locally.

`loadSiteContext()` memoizes both reads per request, so a page issues one config read and one
translations read however many components ask for them. The dev log shows each once. Two of
either means something bypassed `loadSiteContext`, or the memo key stopped matching — see
`perRequest` in [server/request-memo.ts](../server/request-memo.ts), which is what makes the two
hooks agree (#108).

⚠ **Count on a warm server only.** While Vite is still optimizing dependencies it logs
`[vite] program reload` and rebuilds the SSR module graph mid-request. That resets every
module-level memo, so a cold first render shows duplicate reads that a warm one does not. Request
the page twice and count the second.

## The dev server can serve stale modules

`pnpm dev` (Vike/Vite) sometimes serves a stale module or render after an edit. For example, a
request that makes zero SahajCloud calls can still render the old nav. For a data-layer change,
prefer a unit test plus CI verification over trusting one dev-server probe. Restart through the
`workflow` plugin's `dev-server.sh restart`: it serves each worktree on `basePort + hash % 20`, so
killing a fixed 5173 stops a server this session never started.

Restart it rather than trusting HMR after adding a page or route file, after editing `+config.ts`
or `+route.ts`, after changing `.env`, and when a Workers binding does not take: the running server
updates files it already knows and does not see new ones.
