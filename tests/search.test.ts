import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseIos } from '../src/parser/ios.ts'
import type { Message } from '../src/parser/types.ts'
import { findRanges, toTerms } from '../src/search/match.ts'
import { createSearch, type SearchQuery } from '../src/search/search.ts'

const sample = readFileSync(new URL('../src/fixtures/sample-ios.txt', import.meta.url), 'utf8')

/** One message a day from 1 March 2026, by Ana and Ben in turn. */
function chat(...texts: string[]): Message[] {
  return texts.map((text, id) => ({
    id,
    timestamp: new Date(Date.UTC(2026, 2, 1 + id, 12)),
    author: id % 2 === 0 ? 'Ana' : 'Ben',
    kind: 'text',
    text,
  }))
}

function find(messages: Message[], query: Partial<SearchQuery>) {
  return createSearch(messages)({ text: '', limit: 50, ...query })
}

const texts = (messages: Message[], query: Partial<SearchQuery>) =>
  find(messages, query).hits.map((hit) => hit.message.text)

const highlighted = (text: string, query: string) =>
  findRanges(text, toTerms(query)).map(([start, end]) => text.slice(start, end))

describe('toTerms', () => {
  it.each([
    ['when did we plan the Bali trip?', ['plan', 'bali', 'trip']],
    ['bali Bali BALI', ['bali']],
    ['where are you', ['where', 'are', 'you']],
    ['🎉', ['🎉']],
    ['8:30', ['8:30']],
    ['?', ['?']],
    ['   ', []],
  ])('reads %j as %j', (query, terms) => {
    expect(toTerms(query)).toEqual(terms)
  })
})

describe('findRanges', () => {
  it.each([
    ['Party with the artist', 'art', ['art']],
    ['Bali, bali and Balinese', 'bali', ['Bali', 'bali', 'Bali']],
    ['Café or cafe\u0301', 'cafe', ['Café', 'cafe\u0301']],
    ['Zoë’s place', "zoe's", ['Zoë’s']],
    ['👍🏽 yes 🎂🎉', '🎉', ['🎉']],
    ['love ❤️', '❤', ['❤️']],
    ['明天去海滩吗', '海滩', ['海滩']],
    ['ΟΔΟΣ', 'οδος', ['ΟΔΟΣ']],
    ['sunday sun', 'sun sunday', ['sunday', 'sun']],
    ['nothing here', 'bali', []],
  ])('in %j, %j highlights %j', (text, query, expected) => {
    expect(highlighted(text, query)).toEqual(expected)
  })
})

describe('createSearch', () => {
  const messages = chat('Bali?', 'yes', 'book Bali flights', 'done', 'the trip to bali', 'nice')

  it('finds messages, newest first', () => {
    expect(texts(messages, { text: 'bali' })).toEqual([
      'the trip to bali',
      'book Bali flights',
      'Bali?',
    ])
  })

  it('keeps only the messages with the most search words', () => {
    expect(texts(messages, { text: 'when is the Bali trip' })).toEqual(['the trip to bali'])
    expect(texts(messages, { text: 'bali volcano' })).toHaveLength(3)
  })

  it('gives two messages on each side, and fewer at the ends', () => {
    const { hits } = find(messages, { text: 'bali' })
    const around = hits.map(({ before, after }) => [
      before.map((message) => message.id),
      after.map((message) => message.id),
    ])
    expect(around).toEqual([
      [[2, 3], [5]],
      [
        [0, 1],
        [3, 4],
      ],
      [[], [1, 2]],
    ])
  })

  it('filters by person', () => {
    expect(texts(messages, { text: 'bali', author: 'Ben' })).toEqual([])
    expect(texts(messages, { author: 'Ben' })).toEqual(['nice', 'done', 'yes'])
  })

  it('includes the whole of the first and last day', () => {
    const edges = chat('a', 'b', 'c').map((message, index) => ({
      ...message,
      timestamp: new Date(Date.UTC(2026, 2, 1 + index, index === 1 ? 0 : 23, 59, 59)),
    }))
    expect(texts(edges, { from: '2026-03-02', to: '2026-03-02' })).toEqual(['b'])
    expect(texts(edges, { from: '2026-03-02' })).toEqual(['c', 'b'])
    expect(texts(edges, { to: '2026-03-01' })).toEqual(['a'])
  })

  it('finds nothing when nothing was asked', () => {
    expect(find(messages, {})).toEqual({ total: 0, hits: [] })
    expect(find(messages, { text: '  ' })).toEqual({ total: 0, hits: [] })
  })

  it('counts every match but returns no more than the limit', () => {
    const { total, hits } = find(messages, { text: 'bali', limit: 2 })
    expect(total).toBe(3)
    expect(hits).toHaveLength(2)
  })

  it('never returns system lines, even as context', () => {
    const [first, second, third] = chat('hello', 'Ana added Ben', 'goodbye')
    const mixed = [first!, { ...second!, author: null, kind: 'system' as const }, third!]
    expect(find(mixed, { text: 'added' }).total).toBe(0)
    expect(find(mixed, { text: 'goodbye' }).hits[0]?.before).toEqual([first])
  })

  it('searches 200,000 messages in under a second', () => {
    const parsed = parseIos(sample).messages
    const big = Array.from({ length: Math.ceil(200_000 / parsed.length) }, () => parsed).flat()
    const search = createSearch(big)
    const start = performance.now()
    expect(search({ text: 'lookout lunch', limit: 50 }).total).toBeGreaterThan(0)
    expect(performance.now() - start).toBeLessThan(1000)
  })
})
