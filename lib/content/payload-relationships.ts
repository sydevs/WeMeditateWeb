/**
 * Helpers for reading the SahajCloud fields whose type does not say what arrived: a relationship
 * or upload, which comes back as a populated document or a bare id depending on the read depth and
 * the publish state, and a number inside an untyped json field.
 */

/** Narrows a relationship field to its populated document, not a bare id. */
export function isPopulated<T extends object = Record<string, unknown>>(
  value: unknown,
): value is T {
  return typeof value === 'object' && value !== null
}

/** Resolves a populated Image relationship to its URL, or undefined if unpopulated. */
export function populatedImageUrl(image: unknown): string | undefined {
  return isPopulated(image) && typeof image.url === 'string' ? image.url : undefined
}

/** A number a json field really holds, or undefined for anything else — `null`, `NaN`, a string. */
export function asFiniteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}
