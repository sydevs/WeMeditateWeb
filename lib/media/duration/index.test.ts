import { describe, it, expect } from 'vitest'
import { formatDuration } from './index'

describe('formatDuration', () => {
  it.each([
    [0, '0:00'],
    [5, '0:05'],
    [65, '1:05'],
    [90, '1:30'],
    [120, '2:00'],
    [3599, '59:59'],
    [3600, '1:00:00'],
    [3661, '1:01:01'],
  ])('formats %i seconds as %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected)
  })

  it('truncates a fractional second rather than rounding it up', () => {
    // `currentTime` arrives fractional, not as a stored integer.
    expect(formatDuration(89.9)).toBe('1:29')
  })

  it('shows the hour field when the guide reaches an hour', () => {
    expect(formatDuration(35, 3600)).toBe('0:00:35')
    expect(formatDuration(35, 3599)).toBe('0:35')
  })

  // A media element's duration is NaN until its metadata loads, and would print `NaN:NaN`.
  it.each([
    [-1, '0:00'],
    [Number.NaN, '0:00'],
    [Number.POSITIVE_INFINITY, '0:00'],
  ])('answers 0:00 for %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected)
  })
})
