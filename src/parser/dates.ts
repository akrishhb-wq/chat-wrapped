import type { DateOrder } from './types.ts'

/** The three numbers of a date in the order they were written. */
export type DateNumbers = readonly [number, number, number]

const isYear = (value: number) => value >= 1000

/** True if the numbers make a sensible date in at least one order. */
export function couldBeDate(date: DateNumbers): boolean {
  return (['DMY', 'MDY', 'YMD'] as const).some((order) => toUtcDay(date, order) !== null)
}

/**
 * Works out the date order from numbers that can only be a day (above 12).
 * The most common answer wins, so one odd line cannot change the whole chat.
 * Returns null when every date could be read both ways.
 */
export function detectDateOrder(dates: Iterable<DateNumbers>): DateOrder | null {
  const votes = { DMY: 0, MDY: 0, YMD: 0 }
  for (const [first, second] of dates) {
    if (isYear(first)) votes.YMD++
    else if (first > 12) votes.DMY++
    else if (second > 12) votes.MDY++
  }
  const best = Math.max(votes.DMY, votes.MDY, votes.YMD)
  if (best === 0) return null
  if (votes.YMD === best) return 'YMD'
  return votes.DMY === best ? 'DMY' : 'MDY'
}

/** The date order people use in a locale. Defaults to the browser's own. */
export function localeDateOrder(locale?: string): DateOrder {
  const parts = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts()
  const position = (type: string) => parts.findIndex((part) => part.type === type)
  if (position('year') < position('month')) return 'YMD'
  return position('day') < position('month') ? 'DMY' : 'MDY'
}

/** Midnight UTC for the date, or null if it is not a real date in this order. */
export function toUtcDay(date: DateNumbers, order: DateOrder): number | null {
  const [first, second, third] = date
  if (isYear(first) !== (order === 'YMD')) return null
  const year = order === 'YMD' ? first : third
  const month = order === 'MDY' ? first : second
  const day = order === 'DMY' ? first : order === 'MDY' ? second : third
  const fullYear = year < 100 ? 2000 + year : year
  const time = Date.UTC(fullYear, month - 1, day)
  const check = new Date(time)
  // Date.UTC rolls 31 February over to March, so make sure nothing moved.
  return check.getUTCMonth() === month - 1 && check.getUTCDate() === day ? time : null
}

/** Milliseconds since midnight, or null if the time is impossible. */
export function toTimeOfDay(
  hour: number,
  minute: number,
  second: number,
  half: 'a' | 'p' | null,
): number | null {
  if (minute > 59 || second > 59) return null
  if (half === null ? hour > 23 : hour < 1 || hour > 12) return null
  const hours = half === null ? hour : (hour % 12) + (half === 'p' ? 12 : 0)
  return ((hours * 60 + minute) * 60 + second) * 1000
}
