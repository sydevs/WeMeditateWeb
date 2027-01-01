/**
 * Every set of fields `lib/content/records/` declares is tied to the `select` that asks for it.
 *
 * Most SahajCloud fields are optional, so a converter reading one the `select` leaves out compiles
 * and reads `undefined`. `SelectOf` in `server/sahajcloud/selects.ts` turns that into a compile
 * error, but only for a type it is applied to, and nothing else notices one it is not.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { repoRoot, sourceFiles, stripComments } from './_source-scan'

const selects = stripComments(readFileSync(join(repoRoot, 'server/sahajcloud/selects.ts'), 'utf8'))

const declared = sourceFiles(['lib/content/records/*.ts']).flatMap((file) =>
  [...stripComments(readFileSync(file, 'utf8')).matchAll(/export type (\w+) = Pick</g)].map(
    ([, name]) => name,
  ),
)

describe('the fields of a SahajCloud record', () => {
  it('finds the declarations', () => {
    expect(declared).toEqual(expect.arrayContaining(['LectureFields', 'PageFields', 'WebConfig']))
  })

  it.each(declared)('%s is tied to a select', (name) => {
    expect(selects).toMatch(new RegExp(`SelectOf<(Omit<)?${name}\\b`))
  })
})
