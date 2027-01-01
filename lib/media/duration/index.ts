/**
 * Seconds as text: a clock for a person, an ISO 8601 duration for a `<time>` element.
 */

/** Hours, minutes and seconds of a position. A non-finite or negative input reads as zero. */
function clockParts(seconds: number): { hours: number; minutes: number; seconds: number } {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))

  return {
    hours: Math.floor(total / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  }
}

/**
 * A clock: hours unpadded and shown only from the hour on, minutes padded beside hours, seconds
 * always padded. `guide` is the duration the display belongs to, so a 0:30 position inside a
 * 2-hour window still reads `0:00:30` and the row does not reflow as the hour digit arrives. A
 * source of indeterminate length reports `Infinity`, and a media element `NaN` until its
 * metadata loads.
 *
 * shortcut: Latin digits whatever the locale, where Video.js's own `Time.Value` asks `Intl` for
 * the locale's. Upgrade it when the site launches a locale that writes numbers in another script.
 */
export function formatDuration(seconds: number, guide = 0): string {
  const { hours, minutes, seconds: rest } = clockParts(seconds)
  const padded = String(rest).padStart(2, '0')

  return hours > 0 || guide >= 3600
    ? `${hours}:${String(minutes).padStart(2, '0')}:${padded}`
    : `${minutes}:${padded}`
}

/**
 * An ISO 8601 duration, for a `<time>` element's `dateTime`. Video.js's own `Time.Value` renders
 * a `<time>` carrying one, so a clip's displays match it. The seconds field is always written,
 * so a position spells a value at zero too. `isoDuration` in `lib/seo/structured-data.ts` is a
 * schema.org value rather than a position: it rounds, drops a zero field, and answers `null`
 * below a second.
 */
export function secondsToIsoDuration(seconds: number): string {
  const { hours, minutes, seconds: rest } = clockParts(seconds)

  return `PT${hours > 0 ? `${hours}H` : ''}${minutes > 0 ? `${minutes}M` : ''}${rest}S`
}
