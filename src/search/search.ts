import type { Message } from '../parser/types.ts'
import { findRanges, findTerm, fold, toTerms, type Range } from './match.ts'

export interface SearchQuery {
  text: string
  /** Only messages from this person. */
  author?: string
  /** First and last day to include, as "2026-03-14". */
  from?: string
  to?: string
  /** The most hits to return. */
  limit: number
}

export interface Hit {
  message: Message
  /** The parts of the message to highlight. */
  ranges: Range[]
  /** Up to two messages on each side, oldest first. */
  before: Message[]
  after: Message[]
}

export interface SearchResults {
  /** How many messages matched, including any over the limit. */
  total: number
  /** Newest first. */
  hits: Hit[]
}

const CONTEXT = 2
const DAY = 86_400_000

/** Message times are clock time stored as UTC, and so is "2026-03-14" when it is parsed. */
function toDay(value: string | undefined): number | null {
  const time = value ? Date.parse(value) : Number.NaN
  return Number.isNaN(time) ? null : time
}

/**
 * Searches one chat. Each search reads every message, which takes a few
 * milliseconds and saves building and storing an index.
 */
export function createSearch(messages: readonly Message[]) {
  const sent = messages.filter((message) => message.kind !== 'system')
  let folded: string[] | undefined

  return function search({ text, author, from, to, limit }: SearchQuery): SearchResults {
    const terms = toTerms(text)
    const first = toDay(from) ?? -Infinity
    const lastDay = toDay(to)
    const end = lastDay === null ? Infinity : lastDay + DAY
    const filtered = Boolean(author) || first !== -Infinity || end !== Infinity
    if (terms.length === 0 && (text.trim() !== '' || !filtered)) return { total: 0, hits: [] }

    folded ??= sent.map((message) => fold(message.text))
    // Keeps the messages with the most search words in them, so one extra word never hides them all.
    let best = terms.length === 0 ? 0 : 1
    let matches: number[] = []
    for (let index = sent.length - 1; index >= 0; index--) {
      const message = sent[index]!
      const time = message.timestamp.getTime()
      if (time < first || time >= end || (author && message.author !== author)) continue
      const line = folded[index]!
      let score = 0
      for (const term of terms) if (findTerm(line, term) !== -1) score++
      if (score < best) continue
      if (score > best) {
        best = score
        matches = []
      }
      matches.push(index)
    }

    return {
      total: matches.length,
      hits: matches.slice(0, limit).map((index) => {
        const message = sent[index]!
        return {
          message,
          ranges: findRanges(message.text, terms),
          before: sent.slice(Math.max(0, index - CONTEXT), index),
          after: sent.slice(index + 1, index + 1 + CONTEXT),
        }
      }),
    }
  }
}
