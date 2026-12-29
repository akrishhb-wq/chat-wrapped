// Dates in the stats are export clock time stored as UTC, so they are shown as UTC.
const count = new Intl.NumberFormat('en')
const longDay = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
const longDayAndYear = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const dayAndMonth = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
const dayMonthYear = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

export const formatCount = (value: number) => count.format(value)

export const plural = (value: number, one: string, many = `${one}s`) =>
  `${formatCount(value)} ${value === 1 ? one : many}`

/** For example "Saturday 14 March", or "Saturday 14 March 2026" with the year. */
export const formatDay = (date: Date, withYear = false) =>
  (withYear ? longDayAndYear : longDay).format(date).replace(',', '')

/** For example "3 March to 26 March". Two dates in different years always show them. */
export function formatRange(start: Date, end: Date, withYear = false): string {
  const sameYear = start.getUTCFullYear() === end.getUTCFullYear()
  const format = sameYear && !withYear ? dayAndMonth : dayMonthYear
  return `${format.format(start)} to ${format.format(end)}`
}

/** 0 becomes "midnight", 12 becomes "midday" and 20 becomes "8pm". */
export function formatHour(hour: number): string {
  if (hour === 0) return 'midnight'
  if (hour === 12) return 'midday'
  return hour < 12 ? `${hour}am` : `${hour - 12}pm`
}

/** Android exports have no seconds, so a quick reply there can be 0 seconds long. */
export function formatDuration(seconds: number): string {
  const whole = Math.round(seconds)
  if (whole < 1) return 'under 1 min'
  if (whole < 60) return `${whole} sec`
  // Most people reply within minutes, so whole minutes would hide who won.
  if (whole < 600 && whole % 60 !== 0) return `${Math.floor(whole / 60)} min ${whole % 60} sec`
  const minutes = Math.round(whole / 60)
  if (minutes < 60) return `${minutes} min`
  const rest = minutes % 60
  return rest === 0 ? `${minutes / 60} hr` : `${Math.floor(minutes / 60)} hr ${rest} min`
}
