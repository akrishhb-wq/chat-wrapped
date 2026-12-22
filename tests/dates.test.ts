import { describe, expect, it } from 'vitest'
import { detectDateOrder, localeDateOrder, toTimeOfDay, toUtcDay } from '../src/parser/dates.ts'

describe('detectDateOrder', () => {
  it.each([
    ['DMY', [3, 4, 2026], [21, 12, 2026]],
    ['MDY', [3, 4, 26], [12, 21, 26]],
    ['YMD', [2026, 3, 4], [2026, 12, 21]],
  ] as const)('finds %s', (order, unclear, clear) => {
    expect(detectDateOrder([unclear, clear])).toBe(order)
  })

  it('goes with the majority when one line disagrees', () => {
    expect(
      detectDateOrder([
        [21, 12, 2026],
        [22, 12, 2026],
        [12, 25, 2026],
      ]),
    ).toBe('DMY')
  })

  it('returns null when every date could be read both ways', () => {
    expect(detectDateOrder([[3, 4, 2026]])).toBeNull()
    expect(detectDateOrder([])).toBeNull()
  })
})

describe('localeDateOrder', () => {
  it.each([
    ['en-AU', 'DMY'],
    ['en-US', 'MDY'],
    ['sv-SE', 'YMD'],
  ])('%s is %s', (locale, order) => {
    expect(localeDateOrder(locale)).toBe(order)
  })
})

describe('toUtcDay', () => {
  it('reads each order', () => {
    const expected = Date.UTC(2026, 11, 21)
    expect(toUtcDay([21, 12, 26], 'DMY')).toBe(expected)
    expect(toUtcDay([12, 21, 2026], 'MDY')).toBe(expected)
    expect(toUtcDay([2026, 12, 21], 'YMD')).toBe(expected)
  })

  it('rejects dates that do not exist', () => {
    expect(toUtcDay([31, 2, 2026], 'DMY')).toBeNull()
    expect(toUtcDay([29, 2, 2026], 'DMY')).toBeNull()
    expect(toUtcDay([29, 2, 2024], 'DMY')).not.toBeNull()
    expect(toUtcDay([1, 13, 2026], 'DMY')).toBeNull()
  })
})

describe('toTimeOfDay', () => {
  const HOUR = 3_600_000

  it('handles noon and midnight', () => {
    expect(toTimeOfDay(12, 0, 0, 'a')).toBe(0)
    expect(toTimeOfDay(12, 0, 0, 'p')).toBe(12 * HOUR)
    expect(toTimeOfDay(0, 0, 0, null)).toBe(0)
    expect(toTimeOfDay(11, 0, 0, 'p')).toBe(23 * HOUR)
  })

  it('rejects impossible times', () => {
    expect(toTimeOfDay(24, 0, 0, null)).toBeNull()
    expect(toTimeOfDay(13, 0, 0, 'p')).toBeNull()
    expect(toTimeOfDay(9, 60, 0, null)).toBeNull()
  })
})
