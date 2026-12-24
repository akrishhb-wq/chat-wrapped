import type { Personality } from './types.ts'

const DAY_OR_TIME =
  /\b(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|today|tonight|tomorrow|weekend)\b|\b\d{1,2}(?::\d{2}|\s?[ap]m\b)/i
const LAUGH = /😂|🤣|\b(?:(?:ha){2,}h?|lo+l|lmf?ao+)\b/i

export interface PersonalityCounts {
  messages: number
  media: number
  /** Messages sent from 21:00 to 00:59. */
  late: number
  /** Messages with something typed in them. */
  texts: number
  words: number
  questions: number
  plans: number
  laughs: number
}

export const emptyCounts = (): PersonalityCounts => ({
  messages: 0,
  media: 0,
  late: 0,
  texts: 0,
  words: 0,
  questions: 0,
  plans: 0,
  laughs: 0,
})

export function countText(counts: PersonalityCounts, text: string, words: number): void {
  counts.texts++
  counts.words += words
  if (text.includes('?')) counts.questions++
  if (DAY_OR_TIME.test(text)) counts.plans++
  if (LAUGH.test(text)) counts.laughs++
}

interface Rule {
  label: string
  score: (counts: PersonalityCounts) => number
  /** The score a chat needs to earn the label. */
  needs: number
  reason: (score: number) => string
}

const percent = (share: number) => `${Math.round(share * 100)}%`

const RULES: readonly Rule[] = [
  {
    label: 'The planners',
    score: (counts) => counts.plans / counts.texts,
    needs: 0.12,
    reason: (score) => `${percent(score)} of messages mention a day or a time`,
  },
  {
    label: 'The curious ones',
    score: (counts) => counts.questions / counts.texts,
    needs: 0.25,
    reason: (score) => `${percent(score)} of messages ask a question`,
  },
  {
    label: 'The comedians',
    score: (counts) => counts.laughs / counts.texts,
    needs: 0.15,
    reason: (score) => `${percent(score)} of messages are laughing`,
  },
  {
    label: 'The late-night philosophers',
    score: (counts) => counts.late / counts.messages,
    needs: 0.35,
    reason: (score) => `${percent(score)} of messages are sent between 9pm and 1am`,
  },
  {
    label: 'The photographers',
    score: (counts) => counts.media / counts.messages,
    needs: 0.25,
    reason: (score) => `${percent(score)} of messages are photos and other media`,
  },
  {
    label: 'The novelists',
    score: (counts) => counts.words / counts.texts,
    needs: 15,
    reason: (score) => `The average message is ${Math.round(score)} words long`,
  },
]

/** Picks the rule the chat beats by the widest margin. On a tie, the earlier rule wins. */
export function pickPersonality(counts: PersonalityCounts): Personality | null {
  if (counts.messages === 0) return null
  let best: Personality = { label: 'The all-rounders', reason: 'A bit of everything' }
  let bestMargin = 0
  for (const rule of RULES) {
    // A chat with no text at all divides by zero, which must not win.
    const score = rule.score(counts) || 0
    const margin = score / rule.needs
    if (margin >= 1 && margin > bestMargin) {
      bestMargin = margin
      best = { label: rule.label, reason: rule.reason(score) }
    }
  }
  return best
}
