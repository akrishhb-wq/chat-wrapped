import type { MediaType } from '../parser/types.ts'

/** One calendar year, or the whole chat. */
export type Period = number | 'all'

export interface Silence {
  /** The last message before the silence, and the one that ended it. */
  start: Date
  end: Date
  /** Whole days between the two. */
  days: number
}

export interface PersonStats {
  name: string
  messages: number
  words: number
  /** Average over messages that have words in them. */
  wordsPerMessage: number
  media: number
  /** Messages sent from 00:00 to 03:59. */
  nightMessages: number
  replies: number
  medianReplySeconds: number | null
  longestSilence: Silence | null
}

export interface Winner {
  name: string
  /** Other people with the same score. Empty when there was a clear winner. */
  tiedWith: string[]
  /** How a tie was settled, for example "more words". Null when there was no tie. */
  tieBreak: string | null
}

export interface Count {
  value: string
  count: number
}

export interface Personality {
  label: string
  /** The rule that picked the label, for example "31% of messages ask a question". */
  reason: string
}

/** Like message timestamps, every date here is export clock time stored as UTC. */
export interface WrappedStats {
  period: Period
  /** Years with messages in them, newest first. */
  years: number[]
  totals: {
    /** Everything people sent, including media and messages they later deleted. */
    messages: number
    words: number
    media: number
    mediaByType: Record<MediaType, number>
    /** False when the export only says "media omitted", so photos and voice notes cannot be counted. */
    mediaTypesKnown: boolean
    deleted: number
    activeDays: number
  }
  /** Most messages first. */
  people: PersonStats[]
  yapper: Winner | null
  fastestReplier: Winner | null
  ghost: Winner | null
  nightOwl: Winner | null
  peakDay: { date: Date; messages: number; peakHour: number } | null
  topEmojis: Count[]
  topWords: Count[]
  personality: Personality | null
}
