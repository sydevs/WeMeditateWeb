# SahajCloud reads (`server/sahajcloud/`)

The SahajCloud (PayloadCMS) API validates every API-client read. Import one from
`@/server/sahajcloud` (its `index.ts`), never from a file inside it.
[docs/rules/rest-api.md](../../docs/rules/rest-api.md) has the procedure for adding one; these are
the rules each follows.

## Always send `select`, `populate` at depth > 1, and `locale`

- **`select`** on a collection read, and **`populate`** whenever `depth > 1`: without either the
  API answers **400**, not 403. A `populate` entry also restricts the relationship to the fields
  it lists, so one left out comes back missing — empty content, dead links.
- **`locale`**, from the caller (`pageContext.locale`), for localized content: `title` may not
  resolve without one. **`slug` is not localized upstream**, which is why one path serves every
  locale and carries the whole `hreflang` cluster.
- Type the `select`/`populate` constants in [selects.ts](selects.ts) against the generated
  `*Select` interfaces, so a schema change is a compile error, not a runtime 400.
- ⚠ **Return the shape the `select` asked for, never the generated document.** A read narrowed
  to four fields that hands back a `Page` lets consumers typecheck `page.content` and read
  `undefined` at runtime. Pair the narrow type with a select type derived from it, so neither can
  drift — [types/sahajcloud.ts](../../types/sahajcloud.ts) has the pattern. A by-id or by-slug read
  answers `SelectedDocument`, which does this for you.

## Treat a bare id as unpublished — degrade, do not break

A published page populates into an object. The API returns an unpublished or trashed one as a
bare numeric id, which renders as a dead `/undefined`. Filter relationship arrays to populated
objects with a non-empty slug before building links (`partitionPublishedPages` in
[web-config.ts](web-config.ts)), and log a Sentry warning naming what you dropped. That gap is
SahajCloud's data: never hide it, never throw a 500.

⚠ **A warning on a read is on the hot path, so bound its volume.** These reads run per render and
nothing caches them, so every warning goes through `warnOnce`
([error-utils.ts](../error-utils.ts)), whose doc owns that bound. Lower the volume, never the
level — a warning nobody can afford to leave on gets turned off, and the gap goes invisible
again.

## A read returns the raw record; `lib/content/` says what it means

A read hands back what SahajCloud sent. **What a record *means* — the title where one field is
blank, the poster, the length, the frames — is answered once, in that collection's module under
`lib/content/`**: `toLectureData` ([lecture-data.ts](../../lib/content/lecture-data.ts)) and
`toMeditationData` ([meditation-data.ts](../../lib/content/meditation-data.ts)) are the two.
`docs/stack.md` carries the row.

Four rules hold it there:

- **Each is a pure function in `lib/`, never in `server/`.** Live preview runs it again in the
  browser on every unsaved edit, and ESLint refuses an `@/server/*` import
  where a browser can load it.
- **The read keeps returning the raw record.** Live preview lays unsaved raw fields over it, so a
  converted one cannot take its place.
- **Neither checks a field's type.** SahajCloud validates a json field on save and publishes its
  type (`LectureMetadata`, `MeditationFrames`), so the code reads that type. Zod is for a custom
  endpoint, which has none, and must not reach the browser.
- **A second read and a `warnOnce` report stay here**, as in [user-choices.ts](user-choices.ts)
  and `getLecture`.

A collection earns a module once two or more surfaces must answer the **same** question about a
record — the blank title, the poster, the length, the frames.

Pages and songs have none, though more than one surface reads a page: `PageTemplate` draws
`page.title` as the `<h1>` and `pageSeo` takes `page.meta?.title || page.title`, and the editor's
SEO override exists to differ from the heading, so there is no shared answer for a module to hold.
What those reads do share — a bare relationship id means unpublished — already belongs to
[payload-relationships.ts](../../lib/content/payload-relationships.ts). Nor does the card builder
([lib/content/blocks.ts](../../lib/content/blocks.ts)) branch on a collection: its caller passes
the link, the image and the facets.

## Custom root endpoints are not collection reads

The atlas endpoints, the `related-*` endpoints, a meditation's `/songs` and the lectures
`/for-audience` feed belong to no collection, so the SDK cannot express them. Every one reads
through [fetch.ts](fetch.ts), handed a path and never a URL: it refuses anything not
site-relative, so a path SahajCloud computed cannot move the request off its origin. `select` and
`populate` do not apply.

⚠ **Every one is handed a Zod schema, and the body's type is inferred from it.** Never write the
response type by hand: a hand-mirrored type is what `pnpm types:cms` cannot catch drifting. The
schemas live in [lib/atlas/responses.ts](../../lib/atlas/responses.ts) and
[lib/content/responses.ts](../../lib/content/responses.ts), where both sides can name their types;
[docs/rules/zod-validation.md](../../docs/rules/zod-validation.md) owns the boundary.

Pick the reader by the answer's shape:

| The answer | Read it with |
| --- | --- |
| One document | `sahajCloudFetch`, or `sahajCloudFetchOptional` where a 404 is an answer |
| A list of rows | `sahajCloudFetchList`, which drops and reports a row the schema refuses, and fails on a body carrying no list at all |

A `content-index` block's `apiEndpoint` names a collection read for every type but lectures, so the
SDK makes it: [content-index.ts](content-index.ts) takes the filters and the sort from the endpoint
and adds this site's own `select`.

⚠ **Never call `fetch` for SahajCloud directly.** `fetchWithErrorDetails`, under both the SDK and
`sahajCloudFetch`, bounds every call; a raw `fetch` has none. `fetch.ts` holds the two bounds and
why a write gets the longer one.

⚠ **`GET /api/atlas/sitemap` is scoped to the calling key's client.** It answers with the atlas
URLs that client owns, by SahajCloud's nearest-ancestor ownership walk, so
`getAtlasSitemapUrls` must never go back to reading `regions` and `events` and filtering them
here (#123). **An empty `urls` list is an answer, not a failure**: a client owning no subtree has
nothing to list.

⚠ **Only the two atlas reads send a key of their own, and nothing else may.** Because both
`/api/atlas/*` endpoints answer for the calling key's client, they ask as the service that owns the
atlas subtree — `PUBLIC__SAHAJ_ATLAS_KEY`, the widget's own key, falling back to the server key
where the build has none (#443). They pass it as `apiKey`, in the options every reader takes last.
Every other read omits it and signs with `SAHAJCLOUD_API_KEY`: the atlas key is printed in the map
page's HTML, so a content read that accepted it would be a read anyone could make.
[tests/guards/atlas-key-scope.test.ts](../../tests/guards/atlas-key-scope.test.ts) holds that,
because `tsc` accepts a key at every call site.

Three rules still apply:

- **Degrade on failure, through `degrade`** ([error-utils.ts](../error-utils.ts)), which owns how
  a key is chosen. ⚠ Nothing in this repo caches a read; [CACHING.md](../CACHING.md) says what
  does. A read that degrades silently still needs `withRetry`, which the cache used to supply.
- **Never branch on a status. Pick the reader that matches the read.** `sahajCloudFetch` throws on
  every non-OK response. `sahajCloudFetchOptional` is the same read where a 404 is an answer — an
  unknown id, a stale inbound link — and resolves to `null`, so that case never spends the retry
  ladder, reaches Sentry, or dumps a body. A data-gap 404 takes `sahajCloudFetch` instead. The SDK
  has no such pair, so `getDocumentById` reads the status through
  `readStatus`, the one place a status is read off an error.
  `SahajCloudResponseError`'s doc says why it has to ride there. **A 200 whose body fails its
  schema is a `SchemaMismatchError`**, classified CLIENT so the ladder never spends a retry
  fetching the same bytes, and answered by the caller's own `degrade` fallback.
- **Role gating is real**: the atlas endpoints 403 locally, lacking the `sahaj-atlas-client` role
  ([local-environment](../../docs/local-environment.md)). A refusal means render without the data,
  never a 500.

## `locale=all` returns a per-locale map, not a value

A read with `locale: 'all'` returns every **localized** field as `{ locale: value }`, so a read
for one document in one language must never use it.

Use it only for a locale-agnostic fact, and there are two.

**Which locales a page is published in.** `pages` opts into Payload's
`versions.drafts.localizeStatus` upstream (SahajCloud#718), so `?locale=all&select[_status]=true`
answers it in one query. `getPageLocaleStatus` in [pages.ts](pages.ts) is the only single-document
read that sends `all`, and its doc owns why that is a second read, not a replacement.

⚠ **Reaching a `meditations` row at all.** `filterMeditationsByLocale` appends
`{ locale: { equals: req.locale } }` to every `find` on that collection, and each row belongs to
one locale rather than localizing its fields, so `?locale=fr&where[id][in]=…` answers
`totalDocs: 0` and a list of meditations renders empty on a 200 page in every non-English locale.
`locale=all` is exempt from that filter, so it is the only spelling that finds every row;
`locale=en` finds only the English ones. `getMeditationsByIds` in [meditations.ts](meditations.ts) is
the reader, and it selects only unlocalized fields, so nothing it reads comes back as a map.

To ask whether one localized field is written in the requested locale, do not read twice: pass
`fallbackLocale: false` to `getDocumentById` / `getLecture`. Only for a route that redirects on the
answer, because it blanks every other unwritten field in that read too.

**Only `pages` (and `app-cards`) carry the map.** `meditations` returns `_status` as a plain
string and `lectures` omits it; neither claims a translation in a `hreflang` cluster, so
`advertisedLocales` (`lib/seo/hreflang.ts`) answers an empty list. Their addresses still redirect
by language ([server/AGENTS.md](../AGENTS.md#an-address-with-no-translation-redirects)).

The API enforces it too: a read at a locale the page is not published in returns **zero docs**,
not a fallback. So a page renders only in a locale it is published in, and its canonical is
self-referential.
