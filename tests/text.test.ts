import { describe, expect, it } from 'vitest'
import { findEmojis, splitWords, stripPeople, stripUrls, toTopWord } from '../src/stats/text.ts'

describe('splitWords', () => {
  it.each([
    ['who is in for sunday?', ['who', 'is', 'in', 'for', 'sunday']],
    ["don't be late, it’s end-to-end", ["don't", 'be', 'late', 'it’s', 'end-to-end']],
    ['meet 8:30\n- bring $1,000', ['meet', '8:30', 'bring', '1,000']],
    ['one.two', ['one', 'two']],
    ['café नमस्ते', ['café', 'नमस्ते']],
    ['😂 ... !!', []],
    ['', []],
  ])('splits %j', (text, words) => {
    expect(splitWords(text)).toEqual(words)
  })
})

describe('stripUrls', () => {
  it('removes links but keeps the words around them', () => {
    const text = stripUrls('look https://example.com/a?b=c and www.example.com now')
    expect(splitWords(text)).toEqual(['look', 'and', 'now'])
  })
})

describe('stripPeople', () => {
  it.each([
    ['ask @Jonah about it', ['ask', 'about', 'it']],
    ['(@Zoë) hi', ['hi']],
    ['write to maya.x+trip@mail.example.com today', ['write', 'to', 'today']],
    ['dinner @7pm or @ home', ['dinner', '7pm', 'or', 'home']],
    ['pizza@home', ['pizza', 'home']],
  ])('reads %j', (text, words) => {
    expect(splitWords(stripPeople(text))).toEqual(words)
  })

  it('stays fast on a very long word', () => {
    const start = performance.now()
    stripPeople(`${'a'.repeat(100_000)} @`)
    expect(performance.now() - start).toBeLessThan(500)
  })
})

describe('toTopWord', () => {
  it.each([
    ['Sunscreen', 'sunscreen'],
    ['Station’s', 'station'],
    ['the', null],
    ['Don’t', null],
    ['dont', null],
    ["that's", null],
    ['ok', null],
    ['8:30', null],
    ['2026', null],
    ['7am', '7am'],
    ['hell', 'hell'],
  ])('turns %j into %j', (word, expected) => {
    expect(toTopWord(word)).toBe(expected)
  })
})

describe('findEmojis', () => {
  it.each([
    ['nice one 👍🏽', ['👍🏽']],
    ['😂😂', ['😂', '😂']],
    ['flags 🇦🇺🇳🇿', ['🇦🇺', '🇳🇿']],
    ['family 👨‍👩‍👧', ['👨‍👩‍👧']],
    ['England 🏴󠁧󠁢󠁥󠁮󠁧󠁿', ['🏴󠁧󠁢󠁥󠁮󠁧󠁿']],
    ['rainbow 🏳️‍🌈', ['🏳️‍🌈']],
    ['number 1️⃣', ['1️⃣']],
    ['both hearts ❤️ \u2764', ['❤️', '❤️']],
    ['mixed 2😂3️⃣b🎉 #️⃣', ['😂', '3️⃣', '🎉', '#️⃣']],
    ['plain 1 # * © ™ text', []],
  ])('reads %j', (text, emojis) => {
    expect(findEmojis(text)).toEqual(emojis)
  })
})
