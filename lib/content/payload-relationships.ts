/**
 * Helpers for working with PayloadCMS relationship and upload fields,
 * which return either as a fully populated document or a bare id
 * (number or string), depending on the read depth and the document's
 * publish state.
 */

/**
 * A relationship as a read answers it: `Fields`, which that read's `populate` names, or a bare id
 * where the document is unpublished.
 */
export type Relation<Fields> = number | Fields | null

/**
 * Narrows a relationship field to its populated document, not a bare id. A typed field needs no
 * type argument: the document's type is the field's own. Only a value of type `unknown`, such as a
 * rich-text node's, takes one.
 */
export function isPopulated<T extends object>(
  value: T | number | string | null | undefined,
): value is T
export function isPopulated<T extends object = Record<string, unknown>>(value: unknown): value is T
export function isPopulated(value: unknown): boolean {
  return typeof value === 'object' && value !== null
}
