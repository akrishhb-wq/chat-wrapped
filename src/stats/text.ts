import { STOP_WORDS } from './stop-words.ts'

const URL = /\b(?:https?:\/\/|www\.)\S+/gi
// The look-behinds stop a long run of letters being read again from every position.
const EMAIL = /(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu
// Starts with a letter, so "@7pm" is still a time.
const MENTION = /(?<![\p{L}\p{N}])@\p{L}[\p{L}\p{M}\p{N}_]*/gu

// Letters and numbers, joined by apostrophes and hyphens ("don't", "end-to-end")
// or by the punctuation inside a number ("8:30", "1,000").
const WORD =
  /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:(?:['’-]|(?<=\d)[:.,](?=\d))[\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu

const MIN_WORD_LENGTH = 3

export const stripUrls = (text: string) => text.replace(URL, ' ')

/** Removes email addresses and "@Maya". They name people, who may not want to be on a card. */
export const stripPeople = (text: string) =>
  text.includes('@') ? text.replace(EMAIL, ' ').replace(MENTION, ' ') : text

export function splitWords(text: string): string[] {
  return text.match(WORD) ?? []
}

/** The form a word is counted under, or null if it is too common or short to be interesting. */
export function toTopWord(word: string): string | null {
  const plain = word.toLowerCase().replaceAll('’', "'")
  if (STOP_WORDS.has(plain)) return null
  // "Maya's" counts with "maya".
  const base = plain.replace(/'s$/, '')
  if (base.length < MIN_WORD_LENGTH || STOP_WORDS.has(base) || !/\p{L}/u.test(base)) return null
  return base
}

const MAYBE_EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u
// The only parts of a message that can hold an emoji. Keycaps such as 3️⃣ start with a plain character.
const EMOJI_PARTS = /[\d#*]?[^\0-\x7f]+/gu
const EMOJI = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[\d#*]\ufe0f?\u20e3)/u
// Unicode counts these as emoji, but people type them as plain symbols.
const PLAIN_SYMBOL = /^[©®™]$/
// A lone character that is drawn as text unless U+FE0F follows it, such as ❤.
const NEEDS_EMOJI_STYLE = /^(?!\p{Emoji_Presentation})\p{Extended_Pictographic}$/u

const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' })

/** Every emoji in the text. Flags, families and skin tones each count as one. */
export function findEmojis(text: string): string[] {
  // Splitting into graphemes is slow, so do as little of it as possible.
  if (!MAYBE_EMOJI.test(text)) return []
  const found: string[] = []
  for (const [part] of text.matchAll(EMOJI_PARTS)) {
    for (const { segment } of graphemes.segment(part)) {
      if (!EMOJI.test(segment) || PLAIN_SYMBOL.test(segment)) continue
      found.push(NEEDS_EMOJI_STYLE.test(segment) ? `${segment}\ufe0f` : segment)
    }
  }
  return found
}
