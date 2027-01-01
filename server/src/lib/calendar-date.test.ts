import { describe, expect, it } from 'vitest'
import { isCalendarDate } from './calendar-date.js'

describe('isCalendarDate', () => {
  it('accepts real calendar days', () => {
    expect(isCalendarDate('2027-01-01')).toBe(true)
    expect(isCalendarDate('2028-02-29')).toBe(true)
    expect(isCalendarDate('2027-12-31')).toBe(true)
  })

  it('rejects impossible calendar days', () => {
    expect(isCalendarDate('2027-02-29')).toBe(false)
    expect(isCalendarDate('2027-04-31')).toBe(false)
    expect(isCalendarDate('2027-13-01')).toBe(false)
    expect(isCalendarDate('2027-00-10')).toBe(false)
    expect(isCalendarDate('2027-01-00')).toBe(false)
  })

  it('rejects other formats', () => {
    expect(isCalendarDate('01/01/2027')).toBe(false)
    expect(isCalendarDate('2027-1-1')).toBe(false)
    expect(isCalendarDate('')).toBe(false)
  })
})
