import { describe, it, expect } from 'vitest'
import { ALL_TIMES_OF_DAY, timeOfDaySlot } from './time-of-day'

/** Midnight UTC on an arbitrary day, so each case moves only the hour. */
const atUtcHour = (hour: number) => new Date(Date.UTC(2026, 0, 15, hour, 30))

describe('timeOfDaySlot', () => {
  it('names each slot at its boundaries, in the zone it is given', () => {
    expect(timeOfDaySlot('UTC', atUtcHour(3))).toBe('morning')
    expect(timeOfDaySlot('UTC', atUtcHour(11))).toBe('morning')
    expect(timeOfDaySlot('UTC', atUtcHour(12))).toBe('afternoon')
    expect(timeOfDaySlot('UTC', atUtcHour(16))).toBe('afternoon')
    expect(timeOfDaySlot('UTC', atUtcHour(17))).toBe('evening')
    expect(timeOfDaySlot('UTC', atUtcHour(2))).toBe('evening')
  })

  it('reads the zone it is given, never the host clock', () => {
    // 20:30 UTC is the next morning in Sydney, where the Worker's own clock
    // would say evening.
    expect(timeOfDaySlot('Australia/Sydney', atUtcHour(20))).toBe('morning')
    expect(timeOfDaySlot('UTC', atUtcHour(20))).toBe('evening')
  })

  it('folds midnight into evening, whichever hour the runtime spells it', () => {
    expect(timeOfDaySlot('UTC', new Date(Date.UTC(2026, 0, 15, 0, 5)))).toBe('evening')
  })

  it('answers null rather than guessing when the zone cannot be used', () => {
    expect(timeOfDaySlot(undefined, atUtcHour(9))).toBeNull()
    expect(timeOfDaySlot('', atUtcHour(9))).toBeNull()
    // An unknown zone throws RangeError out of Intl.
    expect(timeOfDaySlot('Mars/Olympus', atUtcHour(9))).toBeNull()
  })
})

describe('ALL_TIMES_OF_DAY', () => {
  it('runs in the order a day does, so the earliest slot is the first entry', () => {
    expect(ALL_TIMES_OF_DAY).toEqual(['morning', 'afternoon', 'evening'])
  })
})
