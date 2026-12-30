import { describe, expect, it } from 'vitest'
import { localDateInputValue } from './date'

describe('localDateInputValue', () => {
  it('formats the local calendar date without converting it to UTC', () => {
    const date = new Date(2026, 11, 31, 0, 30, 0)
    expect(localDateInputValue(date)).toBe('2026-12-31')
  })

  it('pads month and day values', () => {
    expect(localDateInputValue(new Date(2026, 0, 5, 12))).toBe('2026-01-05')
  })

  it('rejects invalid dates', () => {
    expect(() => localDateInputValue(new Date(Number.NaN))).toThrow(RangeError)
  })
})
