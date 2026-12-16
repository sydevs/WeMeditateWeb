/**
 * The visitor's own time of day, as SahajCloud's user choices name it.
 *
 * Pure: it is handed a zone and a clock. The zone is the visitor's, never the host's — a Worker's
 * clock is UTC, and resolving there would show a visitor in Sydney whatever hour UTC is in.
 *
 * The boundaries are the app's, so a mood opens the same meditation on both surfaces:
 * `WeMeditateApp/lib/domain/meditation/utils/meditation_timing.dart`. Upstream names a fourth,
 * night, which folds into evening here; `server/user-choices.ts` says what that means for a
 * choice's fields.
 */

/** Every slot the site offers, in the order a day runs. */
export const ALL_TIMES_OF_DAY = ['morning', 'afternoon', 'evening'] as const

/** The slots a choice's `timings` can name and the site offers. */
export type TimeOfDay = (typeof ALL_TIMES_OF_DAY)[number]

/**
 * The slot it is in `timezone`, or `null` when the zone cannot be used.
 *
 * `null` is deliberately not a guess: `undefined` resolves against the host's own clock, and an
 * unknown zone string throws `RangeError` out of `Intl`. The caller decides what an unusable zone
 * shows.
 */
export function timeOfDaySlot(timezone: string | undefined, now: Date): TimeOfDay | null {
  if (typeof timezone !== 'string' || timezone.length === 0) {
    return null
  }

  try {
    const hour =
      Number(
        new Intl.DateTimeFormat('en-US', {
          hour: 'numeric',
          hour12: false,
          timeZone: timezone,
        }).format(now),
        // `hourCycle: h23` is what `hour12: false` asks for, but some runtimes answer `24` for
        // midnight, which is hour 0.
      ) % 24

    if (!Number.isFinite(hour)) return null

    // Morning 3–11, afternoon 12–16, evening 17–2.
    if (hour >= 3 && hour < 12) return 'morning'

    return hour >= 12 && hour < 17 ? 'afternoon' : 'evening'
  } catch {
    return null
  }
}
