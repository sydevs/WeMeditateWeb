---
paths:
  - "server/validation.ts"
  - "server/routes/api/**/schema.ts"
  - "server/sahajcloud/context.ts"
  - "server/sahajcloud/fetch.ts"
  - "lib/atlas/responses.ts"
  - "lib/content/responses.ts"
  - "lib/readable-rows.ts"
  - "pages/**/+data.ts"
  - "components/organisms/FormBuilder/**"
---

# Zod Validation

The project uses Zod 4 for runtime schema validation at critical data boundaries.

## Where validation schemas live

**Route parameters** ([server/validation.ts](../../server/validation.ts)):
- `slugSchema` — a page slug (a lowercased letter in any script, a mark or a digit, in runs
  joined by single hyphens — what `lib/urls/slugify.ts` emits)
- `idSchema` — a numeric id. It coerces the value to a number, validates it, then returns a string

**Request bodies** ([server/routes/api/submissions/schema.ts](../../server/routes/api/submissions/schema.ts)):
- `submissionSchema` — one form submission the same-origin proxy will forward. Its bounds mirror
  SahajCloud's own, and are a cheap refusal at the edge rather than the enforcement: the
  collection re-checks every one per type, against the keys the form's author declared.

**API configuration** ([server/sahajcloud/context.ts](../../server/sahajcloud/context.ts)):
- `sahajCloudContextSchema` — validates the API key and base URL before any SahajCloud read

**A custom endpoint's answer** ([lib/atlas/responses.ts](../../lib/atlas/responses.ts),
[lib/content/responses.ts](../../lib/content/responses.ts)) — see the boundary below.

## Use a validation schema

Call `.parse()` to validate the value. It throws on a bad value.

```typescript
import { slugSchema, idSchema } from '@/server/validation'
import { render } from 'vike/abort'

// In a +data.ts file:
try {
  const slug = slugSchema.parse(routeParams.slug)
  const id = idSchema.parse(routeParams.id) // returns a string
} catch (error) {
  throw render(404, error instanceof Error ? error.message : 'Validation error')
}
```

Vike's `render()` accepts only these status codes: 401, 403, 404, 410, 429, 500, 503. Use 404 for
a validation error — an invalid slug or id means the resource does not exist.

## Add a new validation schema

1. Add the schema to [server/validation.ts](../../server/validation.ts) — or, when only one
   `/api/*` route reads it, to a `schema.ts` in that route's folder:
   ```typescript
   export const mySchema = z.string().min(1).max(100)
   ```
2. Use it in the route handler inside a try/catch:
   ```typescript
   try {
     const value = mySchema.parse(input)
   } catch (error) {
     throw render(404, error instanceof Error ? error.message : 'Invalid input')
   }
   ```

## A custom SahajCloud endpoint is a boundary; a collection read is not

`pnpm types:cms` generates the collection, global and block schema, so **a collection or global
read needs no schema**: one would be a second copy of a generated type, and a strict one would
turn a gap in the content into a broken page. A custom root endpoint is not in that schema, so
its answer is checked instead of typed by hand.

Every `sahajCloudFetch*` takes a schema, so no call site can skip the check
([server/sahajcloud/AGENTS.md](../../server/sahajcloud/AGENTS.md) picks the reader). Six rules
hold:

- **The type comes from the schema**, through `z.output`. Nothing mirrors a response by hand.
- **Describe only the fields this site reads.** Unknown keys are stripped, so a field SahajCloud
  adds changes nothing here.
- **A list is checked row by row**, and so are a `z.record`'s values. A row the schema refuses is
  dropped and the rest render. `sahajCloudFetchList` does this for an endpoint that answers a list,
  and reports what it dropped. Inside a schema, [lib/readable-rows.ts](../../lib/readable-rows.ts)
  does it, unreported. ⚠ A bare `z.array(row).catch([])` or `z.record(key, value).catch({})` is
  all-or-nothing: one bad row would replace the whole list.
- **A list whose emptiness says something is required** (`requiredRows`, not `rowsOf`): "no classes
  are listed here" must never be how a missing list reads. An endpoint that answers a list follows
  the same rule, so a body carrying none is a failure (#123).
- **Any other field the page can do without falls back**, with `.catch()`, to empty or `null`. One
  missing field costs that field and not the page.
- **A failure is a `SchemaMismatchError`**, classified CLIENT, so `withRetry` never re-fetches the
  same bytes and the caller's `degrade` answers its usual fallback.

⚠ **Zod must not reach the browser.** The schemas live in `lib/` so both sides can name their
types, and a browser-loadable file imports only the type, with `import type`, which is erased.
`tests/guards/schema-value-imports.test.ts` holds that — `tsc` and ESLint both accept a value
import, and its only other evidence is a bundle nobody weighs.

## An authored form is not validated with Zod here

`FormBuilder` takes no schema, and there is no prop to pass one. The rules a submission must meet
are the form author's (`required` on a field) and SahajCloud's (per-type allowed keys, length
bounds, the captcha), and neither is knowable from this side — an author adds a field whenever
they like. So the fields validate through react-hook-form's own `required`, `submissionSchema`
bounds the proxied body, and the collection is the authority. A Zod schema mirroring SahajCloud's
rules would be a second copy to keep in step.

## Zod 4 syntax notes

Zod 4 changes some syntax from Zod 3:
- Error types: use a custom interface, not `z.ZodIssue`.
