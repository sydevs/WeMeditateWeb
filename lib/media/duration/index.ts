/**
 * Seconds as a clock: hours unpadded and shown only from the hour on, minutes padded beside
 * hours, seconds always padded. `guide` is the duration the display belongs to, so a 0:30
 * position inside a 2-hour window still reads `0:00:30` and the row does not reflow as the hour
 * digit arrives. A non-finite or negative input reads `0:00`: a source of indeterminate length
 * reports `Infinity`, and a media element reports `NaN` until its metadata loads.
 *
 * shortcut: Latin digits whatever the locale, where Video.js's own `Time.Value` asks `Intl` for
 * the locale's. Upgrade it when the site launches a locale that writes numbers in another script.
 */
export function formatDuration(seconds: number, guide = 0): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const padded = String(total % 60).padStart(2, '0')

  return hours > 0 || guide >= 3600
    ? `${hours}:${String(minutes).padStart(2, '0')}:${padded}`
    : `${minutes}:${padded}`
}
