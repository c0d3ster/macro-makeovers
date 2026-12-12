// Scheduled publishing works in whole days, written YYYY-MM-DD, in US Eastern time. One recipe
// goes live each Monday by default, a few hours before The Weekly Makeover email about it.

const TIME_ZONE = 'America/New_York'
const DATE = /^\d{4}-\d{2}-\d{2}$/
const DAY_MS = 24 * 60 * 60 * 1000
const MONDAY = 1

// Calendar math runs in UTC, where every day is 24 hours
const toUtc = (date: string): Date => new Date(`${date}T00:00:00Z`)
const fromUtc = (date: Date): string => date.toISOString().slice(0, 10)

export const addDays = (date: string, days: number): string =>
  fromUtc(new Date(toUtc(date).getTime() + days * DAY_MS))

// Today's date in US Eastern time
export const publishToday = (now: Date = new Date()): string => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const part = (type: 'year' | 'month' | 'day'): string =>
    parts.find((entry) => entry.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

// A real calendar day: 2026-02-30 is not one
export const isCalendarDate = (value: string): boolean => {
  if (!DATE.test(value)) return false
  const date = toUtc(value)
  return !Number.isNaN(date.getTime()) && fromUtc(date) === value
}

export const daysSinceMonday = (date: string): number =>
  (toUtc(date).getUTCDay() - MONDAY + 7) % 7

// The first Monday after today with no recipe in its week, so scheduling several drafts in a row
// spreads them one a week
export const nextOpenPublishDate = (
  today: string,
  scheduled: readonly string[]
): string => {
  const weekOf = (date: string): string => addDays(date, -daysSinceMonday(date))
  const taken = new Set(scheduled.map(weekOf))
  let monday = addDays(weekOf(today), 7)
  while (taken.has(monday)) monday = addDays(monday, 7)
  return monday
}

// The first day of the month before or after, by offset
export const shiftMonth = (date: string, offset: number): string => {
  const shifted = toUtc(`${date.slice(0, 7)}-01`)
  shifted.setUTCMonth(shifted.getUTCMonth() + offset)
  return fromUtc(shifted)
}

export type CalendarDay = { date: string; inMonth: boolean }

// The calendar weeks of a month, Sunday first. The first and last weeks run into the months on
// either side, marked as outside it. Takes any day in the month.
export const monthGrid = (date: string): CalendarDay[][] => {
  const first = shiftMonth(date, 0)
  const month = first.slice(0, 7)
  const count = (toUtc(shiftMonth(date, 1)).getTime() - toUtc(first).getTime()) / DAY_MS
  const leading = toUtc(first).getUTCDay()
  const weeks = Math.ceil((leading + count) / 7)
  const start = addDays(first, -leading)
  const dayAt = (index: number): CalendarDay => {
    const cell = addDays(start, index)
    return { date: cell, inMonth: cell.slice(0, 7) === month }
  }
  const weekAt = (week: number): CalendarDay[] =>
    Array.from({ length: 7 }, (_, day) => dayAt(week * 7 + day))
  return Array.from({ length: weeks }, (_, week) => weekAt(week))
}

// "December 2026"
export const formatMonth = (date: string): string =>
  toUtc(date).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  })

// Whether two days fall in the same Monday-to-Sunday week
export const isSameWeek = (a: string, b: string): boolean =>
  addDays(a, -daysSinceMonday(a)) === addDays(b, -daysSinceMonday(b))

// "Mon, Dec 14"
export const formatPublishDate = (date: string): string =>
  toUtc(date).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
