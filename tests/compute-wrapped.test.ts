import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseText } from '../src/parser/parse-export.ts'
import type { MediaType, Message, ParsedChat } from '../src/parser/types.ts'
import { computeWrapped } from '../src/stats/compute-wrapped.ts'

/** A message as [time, author, text]. Text starting with "+" is media, and "x" is deleted. */
type Line = [time: string, author: string | null, text: string]

function chatOf(lines: Line[], format: ParsedChat['format'] = 'ios'): ParsedChat {
  const messages = lines.map(([time, author, text], id): Message => {
    const base = { id, timestamp: new Date(`${time}Z`), author, text }
    if (author === null) return { ...base, kind: 'system' }
    if (text === 'x') return { ...base, kind: 'deleted', text: '' }
    if (text.startsWith('+')) {
      const [type = '', caption = ''] = text.slice(1).split(':')
      return { ...base, kind: 'media', mediaType: type as MediaType, text: caption }
    }
    return { ...base, kind: 'text' }
  })
  const participants = [...new Set(lines.flatMap(([, author]) => author ?? []))]
  return { messages, participants, format, dateOrder: 'DMY', warnings: [] }
}

const stats = (lines: Line[]) => computeWrapped(chatOf(lines), 'all')

/** Ana says something, and the person answers after each of the given number of seconds. */
function replies(person: string, day: number, seconds: number[]): Line[] {
  return seconds.flatMap((gap, hour): Line[] => {
    const at = Date.UTC(2026, 2, day, 5 + hour)
    const time = (value: number) => new Date(value).toISOString().slice(0, -1)
    return [
      [time(at), 'Ana', 'hi'],
      [time(at + gap * 1000), person, 'yo'],
    ]
  })
}

describe('totals', () => {
  it('counts messages, words, media and days, but not system lines', () => {
    const { totals } = stats([
      ['2026-03-01T09:00', null, 'Ana created this group'],
      ['2026-03-01T10:00', 'Ana', 'two words'],
      ['2026-03-01T10:01', 'Ben', 'see https://example.com/one/two'],
      ['2026-03-02T10:00', 'Ben', '+image:nice view'],
      ['2026-03-02T10:01', 'Ana', '+audio'],
      ['2026-03-04T10:00', 'Ana', 'x'],
    ])
    expect(totals).toMatchObject({
      messages: 5,
      words: 5,
      media: 2,
      mediaTypesKnown: true,
      deleted: 1,
      activeDays: 3,
    })
    expect(totals.mediaByType).toMatchObject({ image: 1, audio: 1, video: 0, other: 0 })
  })

  it('says when an Android export hides the media types', () => {
    const lines: Line[] = [['2026-03-01T10:00', 'Ana', '+other']]
    const known = (chat: ParsedChat) => computeWrapped(chat).totals.mediaTypesKnown
    expect(known(chatOf(lines, 'android'))).toBe(false)
    expect(known(chatOf(lines, 'ios'))).toBe(true)
    expect(known(chatOf([...lines, ['2026-03-01T10:01', 'Ana', '+audio']], 'android'))).toBe(true)
    expect(known(chatOf([['2026-03-01T10:00', 'Ana', 'hi']], 'android'))).toBe(true)
  })
})

describe('people', () => {
  it('adds up each person, most messages first', () => {
    const { people } = stats([
      ['2026-03-01T03:59', 'Ana', 'one two three'],
      ['2026-03-01T04:00', 'Ben', 'one'],
      ['2026-03-01T04:01', 'Ben', '😂'],
      ['2026-03-01T04:02', 'Ben', '+image'],
    ])
    expect(people.map((person) => person.name)).toEqual(['Ben', 'Ana'])
    expect(people[0]).toMatchObject({ messages: 3, words: 1, wordsPerMessage: 1, media: 1 })
    expect(people[0]).toMatchObject({ nightMessages: 0, replies: 1, medianReplySeconds: 60 })
    expect(people[1]).toMatchObject({ messages: 1, words: 3, wordsPerMessage: 3, media: 0 })
    expect(people[1]).toMatchObject({ nightMessages: 1, replies: 0, medianReplySeconds: null })
  })
})

describe('yapper', () => {
  it('is the person with the most messages', () => {
    const { yapper } = stats([
      ['2026-03-01T10:00', 'Ana', 'a very long message with many words'],
      ['2026-03-01T10:01', 'Ben', 'hi'],
      ['2026-03-01T10:02', 'Ben', 'hi'],
    ])
    expect(yapper).toEqual({ name: 'Ben', tiedWith: [], tieBreak: null })
  })

  it('settles a tie with words, then with who posted first', () => {
    const words = stats([
      ['2026-03-01T10:00', 'Ana', 'hi'],
      ['2026-03-01T10:01', 'Ben', 'hi there'],
    ])
    expect(words.yapper).toEqual({ name: 'Ben', tiedWith: ['Ana'], tieBreak: 'more words' })
    const first = stats([
      ['2026-03-01T10:00', 'Ben', 'hi'],
      ['2026-03-01T10:01', 'Ana', 'hi'],
    ])
    expect(first.yapper).toEqual({ name: 'Ben', tiedWith: ['Ana'], tieBreak: 'posted first' })
  })
})

describe('fastest replier', () => {
  it('uses the median, so one slow reply does not matter', () => {
    const result = stats([
      ...replies('Ben', 1, [10, 20, 30, 40, 3000]),
      ...replies('Cy', 2, [50, 50, 50, 50, 50, 70]),
    ])
    expect(result.fastestReplier?.name).toBe('Ben')
    const median = (name: string) =>
      result.people.find((person) => person.name === name)?.medianReplySeconds
    expect(median('Ben')).toBe(30)
    expect(median('Cy')).toBe(50)
  })

  it('takes the middle of the two middle replies when the count is even', () => {
    const { people } = stats(replies('Ben', 1, [10, 20, 40, 100]))
    expect(people.find((person) => person.name === 'Ben')?.medianReplySeconds).toBe(30)
  })

  it('ignores follow-up messages, gaps of 12 hours and clocks going back', () => {
    const { people } = stats([
      ['2026-03-01T01:00:00', 'Ana', 'hi'],
      ['2026-03-01T13:00:00', 'Ben', 'exactly 12 hours'],
      ['2026-03-01T13:00:05', 'Ben', 'still me'],
      ['2026-03-01T12:30:00', 'Ana', 'clock went back'],
      ['2026-03-02T00:29:59', 'Ben', 'just under 12 hours'],
    ])
    expect(people.find((person) => person.name === 'Ben')?.replies).toBe(1)
    expect(people.find((person) => person.name === 'Ana')?.replies).toBe(0)
  })

  it('is not affected by system lines in between', () => {
    const { people } = stats([
      ['2026-03-01T10:00', 'Ana', 'hi'],
      ['2026-03-01T10:01', null, 'Ana added Cy'],
      ['2026-03-01T10:02', 'Ben', 'hi'],
    ])
    expect(people.find((person) => person.name === 'Ben')?.medianReplySeconds).toBe(120)
  })

  it('needs five replies', () => {
    expect(stats(replies('Ben', 1, [1, 1, 1, 1])).fastestReplier).toBeNull()
    expect(stats(replies('Ben', 1, [1, 1, 1, 1, 1])).fastestReplier?.name).toBe('Ben')
  })

  it('settles a tie with more replies', () => {
    const { fastestReplier } = stats([
      ...replies('Ben', 1, [10, 10, 10, 10, 10]),
      ...replies('Cy', 2, [10, 10, 10, 10, 10, 10]),
    ])
    expect(fastestReplier).toEqual({ name: 'Cy', tiedWith: ['Ben'], tieBreak: 'more replies' })
  })
})

describe('ghost', () => {
  it('is the person with the longest silence', () => {
    const { ghost, people } = stats([
      ['2026-03-01T10:00', 'Ana', 'hi'],
      ['2026-03-01T10:00', 'Ben', 'hi'],
      ['2026-03-04T10:00', 'Ana', 'hi'],
      ['2026-03-05T10:00', 'Ana', 'hi'],
      ['2026-03-11T09:00', 'Ben', 'sorry'],
    ])
    expect(ghost?.name).toBe('Ben')
    expect(people.find((person) => person.name === 'Ben')?.longestSilence).toEqual({
      start: new Date('2026-03-01T10:00Z'),
      end: new Date('2026-03-11T09:00Z'),
      days: 9,
    })
    expect(people.find((person) => person.name === 'Ana')?.longestSilence?.days).toBe(3)
  })

  it('settles a tie with fewer messages', () => {
    const { ghost } = stats([
      ['2026-03-01T10:00', 'Ana', 'hi'],
      ['2026-03-01T10:01', 'Ana', 'hi'],
      ['2026-03-01T10:02', 'Ben', 'hi'],
      ['2026-03-08T10:03', 'Ana', 'hi'],
      ['2026-03-08T10:04', 'Ben', 'hi'],
    ])
    expect(ghost).toEqual({ name: 'Ben', tiedWith: ['Ana'], tieBreak: 'fewer messages' })
  })

  it('needs at least a day of silence', () => {
    const { ghost } = stats([
      ['2026-03-01T10:00', 'Ana', 'hi'],
      ['2026-03-02T09:59', 'Ana', 'hi'],
    ])
    expect(ghost).toBeNull()
  })
})

describe('night owl', () => {
  it('counts midnight to 3:59', () => {
    const { nightOwl } = stats([
      ['2026-03-01T00:00', 'Ana', 'hi'],
      ['2026-03-01T03:59', 'Ana', 'hi'],
      ['2026-03-01T04:00', 'Ben', 'hi'],
      ['2026-03-01T23:59', 'Ben', 'hi'],
      ['2026-03-02T02:00', 'Ben', 'hi'],
    ])
    expect(nightOwl?.name).toBe('Ana')
  })

  it('settles a tie with the bigger share', () => {
    const { nightOwl } = stats([
      ['2026-03-01T02:00', 'Ana', 'hi'],
      ['2026-03-01T02:01', 'Ben', 'hi'],
      ['2026-03-01T12:00', 'Ana', 'hi'],
    ])
    expect(nightOwl).toEqual({
      name: 'Ben',
      tiedWith: ['Ana'],
      tieBreak: 'bigger share of their messages',
    })
  })

  it('is nobody when everyone sleeps', () => {
    expect(stats([['2026-03-01T12:00', 'Ana', 'hi']]).nightOwl).toBeNull()
  })
})

describe('peak day', () => {
  it('finds the busiest day and its busiest hour', () => {
    const { peakDay } = stats([
      ['2026-03-01T10:00', 'Ana', 'hi'],
      ['2026-03-01T10:01', 'Ana', 'hi'],
      ['2026-03-02T10:00', 'Ana', 'hi'],
      ['2026-03-02T21:00', 'Ana', 'hi'],
      ['2026-03-02T21:59', 'Ben', 'hi'],
    ])
    expect(peakDay).toEqual({ date: new Date('2026-03-02Z'), messages: 3, peakHour: 21 })
  })

  it('takes the earliest day and hour on a tie', () => {
    const { peakDay } = stats([
      ['2026-03-01T15:00', 'Ana', 'hi'],
      ['2026-03-01T18:00', 'Ana', 'hi'],
      ['2026-03-02T09:00', 'Ana', 'hi'],
      ['2026-03-02T10:00', 'Ana', 'hi'],
    ])
    expect(peakDay).toEqual({ date: new Date('2026-03-01Z'), messages: 2, peakHour: 15 })
  })
})

describe('top emojis and words', () => {
  it('keeps the five most used, in order', () => {
    const { topEmojis, topWords } = stats([
      ['2026-03-01T10:00', 'Ana', 'Beach beach BEACH, the the the the! 😂😂'],
      ['2026-03-01T10:01', 'Ben', 'tent tent pizza train coffee hat 👍🏽'],
      ['2026-03-01T10:02', 'Ben', '+image:pizza 😂'],
    ])
    expect(topWords).toEqual([
      { value: 'beach', count: 3 },
      { value: 'tent', count: 2 },
      { value: 'pizza', count: 2 },
      { value: 'train', count: 1 },
      { value: 'coffee', count: 1 },
    ])
    expect(topEmojis).toEqual([
      { value: '😂', count: 3 },
      { value: '👍🏽', count: 1 },
    ])
  })

  it('leaves out people who are mentioned but not in the chat', () => {
    const { topWords, totals } = stats([
      ['2026-03-01T10:00', 'Ana', '@Jonah pizza? or ask jonah@example.com'],
    ])
    expect(topWords.map(({ value }) => value)).toEqual(['pizza', 'ask'])
    expect(totals.words).toBe(3)
  })

  it('leaves out the names of people in the chat', () => {
    const { topWords } = stats([
      ['2026-03-01T10:00', 'Ana Lee', "ana @Lee Ana's pizza"],
      ['2026-03-01T10:01', 'Ben 🌿', 'ben'],
    ])
    expect(topWords).toEqual([{ value: 'pizza', count: 1 }])
  })
})

describe('period', () => {
  const chat = chatOf([
    ['2025-12-31T23:59', 'Ana', 'old'],
    ['2026-01-01T00:00', 'Ben', 'new'],
    ['2026-06-01T10:00', 'Ben', 'new'],
  ])

  it('counts only the chosen year', () => {
    const wrapped = computeWrapped(chat, 2025)
    expect(wrapped).toMatchObject({ period: 2025, years: [2026, 2025], totals: { messages: 1 } })
    expect(wrapped.people.map((person) => person.name)).toEqual(['Ana'])
    // The first message of a year does not reply to the last message of the year before.
    expect(computeWrapped(chat, 2026).people[0]?.replies).toBe(0)
    expect(computeWrapped(chat, 'all').totals.messages).toBe(3)
  })

  it('starts with the latest year', () => {
    expect(computeWrapped(chat).period).toBe(2026)
  })

  it('starts with last year when the chat ends in January', () => {
    const january = (year: number) =>
      computeWrapped(
        chatOf([
          [`${year}-05-01T10:00`, 'Ana', 'hi'],
          ['2027-01-03T10:00', 'Ana', 'hi'],
        ]),
      ).period
    expect(january(2026)).toBe(2026)
    expect(january(2024)).toBe(2027)
  })
})

describe('small chats', () => {
  it('works with one person', () => {
    const wrapped = stats([
      ['2026-03-01T10:00', 'Ana', 'hi'],
      ['2026-03-03T10:00', 'Ana', 'hi'],
    ])
    expect(wrapped.yapper?.name).toBe('Ana')
    expect(wrapped.ghost?.name).toBe('Ana')
    expect(wrapped.fastestReplier).toBeNull()
    expect(wrapped.nightOwl).toBeNull()
  })

  it('works with no messages', () => {
    expect(computeWrapped(chatOf([['2026-03-01T10:00', null, 'Ana left']]))).toMatchObject({
      period: 'all',
      years: [],
      people: [],
      yapper: null,
      ghost: null,
      peakDay: null,
      topWords: [],
      personality: null,
    })
  })
})

describe('sample chats', () => {
  const fixture = (name: string) =>
    readFileSync(new URL(`../src/fixtures/${name}`, import.meta.url), 'utf8')
  const expected = JSON.parse(fixture('sample-expected.json'))

  it.each(['sample-ios.txt', 'sample-android.txt', 'sample-android-us.txt'])(
    '%s gives the expected answers',
    (name) => {
      const wrapped = computeWrapped(parseText(fixture(name)), 'all')
      const { messages, media, deleted } = expected
      expect(wrapped.totals).toMatchObject({ messages, media, deleted })
      expect(
        Object.fromEntries(wrapped.people.map((person) => [person.name, person.messages])),
      ).toEqual(expected.perPerson)
      const night = wrapped.people.reduce((sum, person) => sum + person.nightMessages, 0)
      expect(night).toBe(expected.night)
      expect(wrapped.yapper?.name).toBe('Maya')
      expect(wrapped.ghost?.name).toBe('Tomas')
    },
  )

  it('counts 200,000 messages in under 3 seconds', () => {
    const chat = parseText(fixture('sample-ios.txt'))
    const copies = Math.ceil(200_000 / chat.messages.length)
    const messages = Array.from({ length: copies }, () => chat.messages).flat()
    const start = performance.now()
    computeWrapped({ ...chat, messages }, 'all')
    expect(performance.now() - start).toBeLessThan(3000)
  })
})
