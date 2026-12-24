import { describe, expect, it } from 'vitest'
import {
  countText,
  emptyCounts,
  pickPersonality,
  type PersonalityCounts,
} from '../src/stats/personality.ts'

const chat = (counts: Partial<PersonalityCounts>) =>
  pickPersonality({ ...emptyCounts(), messages: 100, texts: 100, words: 500, ...counts })

describe('pickPersonality', () => {
  it.each([
    [{ plans: 20 }, 'The planners', '20% of messages mention a day or a time'],
    [{ questions: 31 }, 'The curious ones', '31% of messages ask a question'],
    [{ laughs: 30 }, 'The comedians', '30% of messages are laughing'],
    [{ late: 40 }, 'The late-night philosophers', '40% of messages are sent between 9pm and 1am'],
    [{ media: 50 }, 'The photographers', '50% of messages are photos and other media'],
    [{ words: 1800 }, 'The novelists', 'The average message is 18 words long'],
    [{}, 'The all-rounders', 'A bit of everything'],
  ])('%j is %s', (counts, label, reason) => {
    expect(chat(counts)).toEqual({ label, reason })
  })

  it('starts exactly at the limit', () => {
    expect(chat({ questions: 25 })?.label).toBe('The curious ones')
    expect(chat({ questions: 24 })?.label).toBe('The all-rounders')
  })

  it('picks the rule that is beaten by the most', () => {
    expect(chat({ questions: 30, laughs: 45 })?.label).toBe('The comedians')
  })

  it('copes with a chat that has no text, or nothing at all', () => {
    expect(chat({ texts: 0, words: 0, media: 100 })?.label).toBe('The photographers')
    expect(pickPersonality(emptyCounts())).toBeNull()
  })
})

describe('countText', () => {
  const count = (text: string) => {
    const counts = emptyCounts()
    countText(counts, text, 1)
    return counts
  }

  it.each(['see you Sunday', 'the 7:42 one', 'at 7pm', '10 am works', 'tomorrow?'])(
    'counts %j as a plan',
    (text) => expect(count(text).plans).toBe(1),
  )

  it.each(['I am in', 'spam 10 amazing', 'happy'])('does not count %j as a plan', (text) =>
    expect(count(text).plans).toBe(0),
  )

  it.each(['😂', 'haha', 'HAHAHAH', 'lol', 'loool', 'lmao'])('counts %j as a laugh', (text) =>
    expect(count(text).laughs).toBe(1),
  )

  it.each(['ha', 'lollipop', 'aha'])('does not count %j as a laugh', (text) =>
    expect(count(text).laughs).toBe(0),
  )
})
