/**
 * The list half of every response schema, shared by
 * [atlas/responses.ts](atlas/responses.ts) and [content/responses.ts](content/responses.ts).
 * [docs/rules/zod-validation.md](../docs/rules/zod-validation.md) owns the rule.
 */

import { z } from 'zod'

/**
 * A list the answer cannot do without: a row the schema refuses costs that row alone.
 *
 * ⚠ It fails where the field is not a list, and where rows arrived and none could be read. Both
 * would otherwise read as an empty list, which is an answer of its own.
 */
export function requiredRows<S extends z.ZodType>(row: S) {
  return z.array(row.nullable().catch(null)).transform((rows, context) => {
    const kept = rows.filter((entry): entry is z.output<S> => entry !== null)

    if (rows.length > 0 && kept.length === 0) {
      context.addIssue({ code: 'custom', message: 'no row could be read' })

      return z.NEVER
    }

    return kept
  })
}

/**
 * The same list where an empty one is an acceptable fallback.
 *
 * ⚠ Never `z.array(row).catch([])`: one bad row would replace the whole list.
 */
export function rowsOf<S extends z.ZodType>(row: S) {
  return requiredRows(row).catch([])
}
