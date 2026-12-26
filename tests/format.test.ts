import { describe, expect, it } from 'vitest'
import { fitFontSize, shorten } from '../src/cards/fit-text.ts'
import { formatDay, formatDuration, formatHour, formatRange, plural } from '../src/cards/format.ts'

const utc = (date: string) => new Date(`${date}Z`)

describe('formatting', () => {
  it.each([
    [0, 'under 1 min'],
    [45, '45 sec'],
    [59.6, '1 min'],
    [272.5, '4 min 33 sec'],
    [300, '5 min'],
    [599.7, '10 min'],
    [760, '13 min'],
    [3590, '1 hr'],
    [3900, '1 hr 5 min'],
  ])('%d seconds is "%s"', (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text)
  })

  it.each([
    [0, 'midnight'],
    [3, '3am'],
    [12, 'midday'],
    [20, '8pm'],
  ])('hour %d is "%s"', (hour, text) => {
    expect(formatHour(hour)).toBe(text)
  })

  it('shows the clock date of the export, whatever the time zone here', () => {
    expect(formatDay(utc('2026-03-14T00:00'))).toBe('Saturday 14 March')
    expect(formatDay(utc('2026-03-14T23:59'))).toBe('Saturday 14 March')
  })

  it('adds years to a range only when they differ', () => {
    expect(formatRange(utc('2026-05-03T18:13'), utc('2026-06-24T18:12'))).toBe('3 May to 24 June')
    expect(formatRange(utc('2025-12-30T10:00'), utc('2026-01-09T10:00'))).toBe(
      '30 December 2025 to 9 January 2026',
    )
  })

  it('counts one thing as one', () => {
    expect(plural(1, 'message')).toBe('1 message')
    expect(plural(1200, 'message')).toBe('1,200 messages')
  })
})

describe('long text', () => {
  it('keeps short names and cuts long ones', () => {
    expect(shorten('Leo 🌿')).toBe('Leo 🌿')
    expect(shorten('abcdefgh', 5)).toBe('abcd…')
  })

  it('never cuts an emoji in half', () => {
    expect(shorten('👨‍👩‍👧👍🏽🇦🇺😂', 3)).toBe('👨‍👩‍👧👍🏽…')
  })

  it('makes text smaller until its longest word fits', () => {
    expect(fitFontSize('Maya', 936, 230)).toBe(230)
    expect(fitFontSize('Tomas', 936, 230)).toBeLessThan(216)
    expect(fitFontSize('Christopherson', 936, 230)).toBeLessThan(110)
  })

  it('makes a phone number small enough to show every digit', () => {
    expect(fitFontSize('+61 412 345 678', 936, 230)).toBeLessThan(190)
  })

  it('stops shrinking before text gets tiny', () => {
    expect(fitFontSize('W'.repeat(28), 936, 230)).toBe(72)
  })
})
