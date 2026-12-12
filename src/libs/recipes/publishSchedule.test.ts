import { describe, expect, it } from 'vitest'

import {
  daysSinceMonday,
  formatMonth,
  formatPublishDate,
  isCalendarDate,
  isSameWeek,
  monthGrid,
  nextOpenPublishDate,
  publishToday,
  shiftMonth,
} from './publishSchedule'

describe('publishSchedule', () => {
  it('uses the US Eastern day, in winter and summer', () => {
    expect(publishToday(new Date('2026-12-14T04:59:00Z'))).toBe('2026-12-13')
    expect(publishToday(new Date('2026-12-14T05:00:00Z'))).toBe('2026-12-14')
    expect(publishToday(new Date('2026-07-06T04:00:00Z'))).toBe('2026-07-06')
  })

  it('only accepts real calendar days', () => {
    expect(isCalendarDate('2026-12-14')).toBe(true)
    expect(isCalendarDate('2026-02-30')).toBe(false)
    expect(isCalendarDate('2026-13-01')).toBe(false)
    expect(isCalendarDate('next week')).toBe(false)
  })

  it('counts days from Monday', () => {
    expect(daysSinceMonday('2026-12-14')).toBe(0)
    expect(daysSinceMonday('2026-12-20')).toBe(6)
  })

  it('suggests the next Monday, never today', () => {
    expect(nextOpenPublishDate('2026-12-10', [])).toBe('2026-12-14')
    expect(nextOpenPublishDate('2026-12-14', [])).toBe('2026-12-21')
  })

  it('skips weeks that already have a recipe, whatever its day', () => {
    expect(nextOpenPublishDate('2026-12-10', ['2026-12-14', '2026-12-23'])).toBe(
      '2026-12-28'
    )
  })

  it('formats the day without shifting it', () => {
    expect(formatPublishDate('2026-12-14')).toBe('Mon, Dec 14')
  })

  it('lays out a month in Sunday-first weeks', () => {
    const weeks = monthGrid('2026-12-14')
    const inMonth = (week: number): (string | undefined)[] =>
      (weeks[week] ?? []).map(({ date, inMonth: isIn }) => (isIn ? date : undefined))

    expect(weeks).toHaveLength(5)
    expect(weeks[0]?.[0]?.date).toBe('2026-11-29')
    expect(inMonth(0)).toEqual([undefined, undefined, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
    expect(inMonth(4)).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', undefined, undefined])
    expect(monthGrid('2027-02-01').flat().filter(({ inMonth: isIn }) => isIn)).toHaveLength(28)
  })

  it('moves between months across a year end', () => {
    expect(shiftMonth('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftMonth('2027-01-15', -1)).toBe('2026-12-01')
    expect(formatMonth('2026-12-01')).toBe('December 2026')
  })

  it('groups days into Monday-to-Sunday weeks', () => {
    expect(isSameWeek('2026-12-14', '2026-12-20')).toBe(true)
    expect(isSameWeek('2026-12-13', '2026-12-14')).toBe(false)
  })
})
