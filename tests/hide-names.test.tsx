import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { hideNames } from '../src/cards/hide-names.ts'
import { pickCards } from '../src/cards/pick-cards.tsx'
import { parseText } from '../src/parser/parse-export.ts'
import { computeWrapped } from '../src/stats/compute-wrapped.ts'

const statsFor = (text: string) => computeWrapped(parseText(text))
const ios = statsFor(
  readFileSync(new URL('../src/fixtures/sample-ios.txt', import.meta.url), 'utf8'),
)
const NAMES = ['Priya S', 'Maya', 'Jonah', 'Tomas', 'Leo 🌿']

describe('hideNames', () => {
  it('leaves no real name on any card', () => {
    const all = pickCards(hideNames(ios))
      .map(({ element }) => renderToStaticMarkup(element))
      .join()
    for (const name of NAMES) expect(all).not.toContain(name)
    expect(all).toContain('Person A')
  })

  it('leaves no real name in the stats, including ties', () => {
    const tied = statsFor('01/03/2026, 10:00 - Ana: hi\n01/03/2026, 10:01 - Ben: hello to you')
    expect(JSON.stringify(hideNames(tied))).not.toMatch(/Ana|Ben/)
  })

  it('keeps counting after Z', () => {
    const [person] = ios.people
    if (!person) throw new Error('The sample has people')
    const people = Array.from({ length: 28 }, (_, index) => ({ ...person, name: `n${index}` }))
    const names = hideNames({ ...ios, people }).people.map(({ name }) => name)
    expect(names[25]).toBe('Person Z')
    expect(names[26]).toBe('Person AA')
    expect(new Set(names).size).toBe(28)
  })
})
