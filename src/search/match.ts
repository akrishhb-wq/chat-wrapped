import { splitWords } from '../stats/text.ts'
import { STOP_WORDS } from '../stats/stop-words.ts'

/** A piece of text to highlight, from `start` up to but not including `end`. */
export type Range = readonly [start: number, end: number]

/** Accents, and the hidden mark that asks for a colourful emoji. */
const MARKS = /[\u0300-\u036f\ufe0f]/g
const ASCII = /^[\0-\x7f]*$/

/** Makes "Café", "CAFE" and "cafe" the same, along with straight and curly apostrophes. */
export function fold(text: string): string {
  if (ASCII.test(text)) return text.toLowerCase()
  return text
    .normalize('NFD')
    .replace(MARKS, '')
    .toLowerCase()
    .replaceAll('ς', 'σ')
    .replaceAll('’', "'")
}

/**
 * The words to look for. Common words are dropped, so "when did we plan the
 * Bali trip?" looks for "plan", "bali" and "trip". A search for only common
 * words, or only emojis or symbols, keeps them.
 */
export function toTerms(query: string): string[] {
  const folded = fold(query)
  const words = splitWords(folded)
  const rare = words.filter((word) => word.length > 2 && !STOP_WORDS.has(word))
  const terms = [rare, words, folded.split(/\s+/)].find((list) => list.length > 0) ?? []
  return [...new Set(terms)].filter((term) => term !== '')
}

const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u
// These are written without spaces, so a word can start anywhere.
const NO_SPACES =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u

/**
 * Where a term starts a word in folded text, or -1. "art" finds "artist" but
 * not "party".
 */
export function findTerm(folded: string, term: string, from = 0): number {
  let at = folded.indexOf(term, from)
  while (at > 0 && LETTER_OR_NUMBER.test(term) && !NO_SPACES.test(term)) {
    if (!LETTER_OR_NUMBER.test(folded[at - 1] ?? '')) break
    at = folded.indexOf(term, at + 1)
  }
  return at
}

/** The parts of the original text that match, in order and without overlaps. */
export function findRanges(text: string, terms: readonly string[]): Range[] {
  // Folding can change the length, so remember which character each part came from.
  let folded = ''
  const starts: number[] = []
  const ends: number[] = []
  let position = 0
  for (const character of text) {
    const part = fold(character)
    for (let i = 0; i < part.length; i++) {
      starts.push(position)
      ends.push(position + character.length)
    }
    folded += part
    position += character.length
    // A mark on its own, such as an accent, belongs to the letter before it.
    if (part === '' && ends.length > 0) ends[ends.length - 1] = position
  }

  const found: [number, number][] = []
  for (const term of terms) {
    let at = findTerm(folded, term)
    while (at !== -1) {
      const last = at + term.length - 1
      found.push([starts[at] ?? 0, ends[last] ?? text.length])
      at = findTerm(folded, term, last + 1)
    }
  }

  const merged: [number, number][] = []
  for (const [start, end] of found.toSorted((a, b) => a[0] - b[0])) {
    const previous = merged.at(-1)
    if (previous && start <= previous[1]) previous[1] = Math.max(previous[1], end)
    else merged.push([start, end])
  }
  return merged
}
