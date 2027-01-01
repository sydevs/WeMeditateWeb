# SahajCloud records (`lib/content/records/`)

One file per record: the fields the site reads from it and, where the site needs a different shape,
the one conversion into that shape. `pnpm types:cms` generates every type these start from.

## At most three types describe a record

| Type | What it is | Where |
| --- | --- | --- |
| `Lecture` | The whole record, generated | `types/payload/payload-types.ts`. Never imported outside this folder and `server/sahajcloud/` (ESLint holds it) |
| `LectureFields` | The fields a read asks for, as a `Pick` of the generated type | here |
| `LectureData` | What the site shows, once a converter has chosen the fallbacks | here, and only where the shape changes |

- **Never write a record's shape by hand.** Derive it from the generated type with `Pick`, so an
  upstream rename is a compile error.
- **A relationship is `Relation<XFields>`**, the other record's own fields or a bare id, and
  `isPopulated` narrows it with no type argument.
- **Infer what a loader returns.** A route exports
  `type PageData = Awaited<ReturnType<typeof data>>` and declares no interface of its own. It
  returns only what a page or a layout reads.
- ⚠ **Every `Pick` here is tied to its `select` with `SelectOf`** in
  [selects.ts](../../../server/sahajcloud/selects.ts). Most fields are optional, so without the tie
  a field the `select` leaves out compiles and reads `undefined`.
  [tests/guards/record-fields.test.ts](../../../tests/guards/record-fields.test.ts) holds that
  each one is tied.
- **A type only `server/sahajcloud/` reads stays there**, derived from its `select`
  (`IndexedChoice` in [user-choices.ts](../../../server/sahajcloud/user-choices.ts)).

## When a record earns a converter

Add `to<Type>Data` when two or more surfaces must answer the **same** question about a record: the
blank title, the poster, the length, the frames. `toMeditationData` and `toLectureData` are two. A
song becomes the player's own `Track`, so its converter is `toTrack`.

A page has none. `PageTemplate` draws `page.title` as the `<h1>` and `pageSeo` takes
`page.meta?.title || page.title`, and the editor's SEO override exists to differ from the heading,
so there is no shared answer to hold.

- **Name it `to<Type>Data`**, never `resolve…` or `parse…`. It cannot fail, and it reads nothing.
  `resolve…` is for a function that looks up other documents, such as `resolveChoices`.
- **It is a pure function, free of server-only code.** Live preview runs it again in the browser on
  every unsaved edit.
- ⚠ **Page data carries the raw record, and the page converts it at render.** Live preview lays
  unsaved raw fields over the record, so a converted one cannot take its place.
- **It checks no field's type.** SahajCloud validates a json field on save and publishes its type
  (`LectureMetadata`, `MeditationFrames`). Handle a blank value, never a wrong type. Zod is for a
  custom endpoint, which has no generated type
  ([zod-validation](../../../docs/rules/zod-validation.md)), and must not reach the browser.

## Add a record, or a field

1. Add the field to the `Pick` in its file here, or a new file named for the record.
2. Name it in the matching constant in `selects.ts`. A new type also needs its `SelectOf` there.
3. Read it in the converter or the component.

Blocks, cards and filter facets are not records: they stay in [blocks.ts](../blocks.ts).
