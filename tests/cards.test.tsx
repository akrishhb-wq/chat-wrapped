import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { pickCards } from '../src/cards/pick-cards.tsx'
import { parseText } from '../src/parser/parse-export.ts'
import { computeWrapped } from '../src/stats/compute-wrapped.ts'
import type { WrappedStats } from '../src/stats/types.ts'

const statsFor = (text: string) => computeWrapped(parseText(text))
const sample = (name: string) =>
  statsFor(readFileSync(new URL(`../src/fixtures/${name}.txt`, import.meta.url), 'utf8'))

const render = (stats: WrappedStats) =>
  Object.fromEntries(pickCards(stats).map(({ id, element }) => [id, renderToStaticMarkup(element)]))

const ios = sample('sample-ios')

describe('cards', () => {
  it('shows all 8 for the sample chat, in story order', () => {
    expect(pickCards(ios).map(({ id }) => id)).toEqual([
      'numbers',
      'yapper',
      'fastest-replier',
      'ghost',
      'peak-day',
      'night-owl',
      'said-the-most',
      'personality',
    ])
  })

  it('puts the right answer on each card', () => {
    const cards = render(ios)
    expect(cards.numbers).toContain('2026 in numbers')
    expect(cards.numbers).toContain('2,296')
    expect(cards.yapper).toContain('832 messages')
    expect(cards['fastest-replier']).toContain('Usually replies in 4 min 33 sec')
    expect(cards.ghost).toContain('Silent for 51 days')
    expect(cards.ghost).toContain('3 May to 24 June')
    expect(cards['peak-day']).toContain('Sunday 15 November')
    expect(cards['peak-day']).toContain('Busiest around 8pm')
    expect(cards['night-owl']).toContain('16 messages between midnight and 4am')
    expect(cards['said-the-most']).toContain('sunday')
    expect(cards.personality).toContain('The planners')
  })

  it('shows the year of a date when the cards cover all time', () => {
    const text = readFileSync(new URL('../src/fixtures/sample-ios.txt', import.meta.url), 'utf8')
    const cards = render(computeWrapped(parseText(text), 'all'))
    expect(cards['peak-day']).toContain('Sunday 15 November 2026')
    expect(cards.ghost).toContain('3 May 2026 to 24 June 2026')
  })

  it('does not claim zero photos when Android hides the media types', () => {
    const { numbers } = render(sample('sample-android'))
    expect(numbers).toContain('Photos and other media')
    expect(numbers).not.toContain('Voice notes')
  })

  it('leaves out cards with nothing to say', () => {
    const cards = render(statsFor('01/03/2026, 10:00 - Ana: hello there'))
    expect(Object.keys(cards)).toEqual([
      'numbers',
      'yapper',
      'peak-day',
      'said-the-most',
      'personality',
    ])
    expect(cards.yapper).toContain('1 message<')
    expect(pickCards(statsFor(''))).toEqual([])
  })

  it('ranks only people with enough replies as fast repliers', () => {
    const days = [20, 21, 22, 23, 24].flatMap((day) => [
      `${day}/12/2026, 10:00 - Ana: hi`,
      `${day}/12/2026, 10:05 - Ben: hi`,
    ])
    const card = render(statsFor([...days, '24/12/2026, 10:06 - Cat: hi'].join('\n')))[
      'fastest-replier'
    ]
    expect(card).toContain('Ben')
    expect(card).not.toContain('Cat')
  })

  it('says when there was a tie', () => {
    const { yapper } = render(
      statsFor('01/03/2026, 10:00 - Ana: hi\n01/03/2026, 10:01 - Ben: hello to you'),
    )
    expect(yapper).toContain('Tied with Ana. Decided by: more words.')
  })
})
