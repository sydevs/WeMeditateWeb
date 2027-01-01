/**
 * The visitor's own time of day, as SahajCloud's user choices name it.
 *
 * Pure: it is handed a zone and a clock. The zone is the visitor's, never the host's — a Worker's
 * clock is UTC, and resolving there would show a visitor in Sydney whatever hour UTC is in.
 *
 * The boundaries are the app's, so a choice opens the same meditation on both surfaces:
 * `WeMeditateApp/lib/domain/meditation/utils/meditation_timing.dart`. SahajCloud also names a
 * night; as in the app, night hours count as evening.
 */

/** Every slot the site offers, in the order a day runs. */
export const ALL_TIMES_OF_DAY = ['morning', 'afternoon', 'evening'] as const

/** The slots a choice's `timings` can name and the site offers. */
export type TimeOfDay = (typeof ALL_TIMES_OF_DAY)[number]

/**
 * The slot it is in `timezone`, or `null` when the zone cannot be used.
 *
 * It never guesses: the caller decides what an unusable zone shows.
 */
export function timeOfDaySlot(timezone: string | undefined, now: Date): TimeOfDay | null {
  // `Intl` reads `undefined` as the host's own zone, and throws on an unknown one.
  if (timezone === undefined) return null

  try {
    const hour = Number(
      new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        hourCycle: 'h23',
        timeZone: timezone,
      }).format(now),
    )

    // Morning 3–11, afternoon 12–16, evening 17–2.
    if (hour >= 3 && hour < 12) return 'morning'

    return hour >= 12 && hour < 17 ? 'afternoon' : 'evening'
  } catch {
    return null
  }
}
