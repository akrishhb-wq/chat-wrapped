import type { MediaType, Message, ParsedChat } from '../parser/types.ts'
import { countText, emptyCounts, pickPersonality } from './personality.ts'
import { findEmojis, splitWords, stripUrls, toTopWord } from './text.ts'
import type { Count, Period, PersonStats, Silence, Winner, WrappedStats } from './types.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR
/** After this long, a message starts a new conversation instead of replying. */
const REPLY_LIMIT = 12 * HOUR
/** One lucky quick answer should not make someone the fastest replier. */
const MIN_REPLIES = 5
const TOP_COUNT = 5

interface PersonTally {
  name: string
  messages: number
  words: number
  texts: number
  media: number
  nightMessages: number
  replyTimes: number[]
  lastAt: number | null
  silence: { start: number; end: number } | null
}

const newTally = (name: string): PersonTally => ({
  name,
  messages: 0,
  words: 0,
  texts: 0,
  media: 0,
  nightMessages: 0,
  replyTimes: [],
  lastAt: null,
  silence: null,
})

const newMediaCounts = (): Record<MediaType, number> => ({
  image: 0,
  video: 0,
  audio: 0,
  sticker: 0,
  document: 0,
  gif: 0,
  other: 0,
})

const addOne = <K>(counts: Map<K, number>, key: K) => counts.set(key, (counts.get(key) ?? 0) + 1)

function median(values: readonly number[]): number | null {
  const sorted = values.toSorted((a, b) => a - b)
  const upper = sorted[Math.floor(sorted.length / 2)]
  const lower = sorted[Math.floor((sorted.length - 1) / 2)]
  return upper === undefined || lower === undefined ? null : (lower + upper) / 2
}

/** The highest counts first. Equal counts keep the order they first appeared in. */
function top(counts: Map<string, number>): Count[] {
  return [...counts]
    .map(([value, count]) => ({ value, count }))
    .toSorted((a, b) => b.count - a.count)
    .slice(0, TOP_COUNT)
}

/** The key with the highest count. On a tie, the lowest key, which is the earliest day or hour. */
function peak(counts: Map<number, number>): { key: number; count: number } | null {
  let best: { key: number; count: number } | null = null
  for (const [key, count] of counts) {
    if (!best || count > best.count || (count === best.count && key < best.key)) {
      best = { key, count }
    }
  }
  return best
}

/**
 * The person with the highest score. A tie goes to the higher second score, then
 * to whoever posted first, so `people` must be in the order they first posted.
 */
function pickWinner(
  people: readonly PersonStats[],
  score: (person: PersonStats) => number,
  second: { rule: string; score: (person: PersonStats) => number },
): Winner | null {
  const highest = (group: readonly PersonStats[], by: (person: PersonStats) => number) => {
    const best = group.reduce((max, person) => Math.max(max, by(person)), -Infinity)
    return group.filter((person) => by(person) === best)
  }
  const tied = highest(people, score)
  const finalists = highest(tied, second.score)
  const [winner] = finalists
  if (!winner) return null
  return {
    name: winner.name,
    tiedWith: tied.filter((person) => person !== winner).map((person) => person.name),
    tieBreak: tied.length === 1 ? null : finalists.length === 1 ? second.rule : 'posted first',
  }
}

/**
 * The year to show first: the latest one. A chat exported in January has barely
 * started its new year, so it gets the year before when there is one.
 */
function defaultPeriod(years: readonly number[], lastAt: number): Period {
  const [latest, previous] = years
  if (latest === undefined) return 'all'
  const endsInJanuary = new Date(lastAt).getUTCMonth() === 0
  return endsInJanuary && previous === latest - 1 ? previous : latest
}

function toPersonStats(tally: PersonTally): PersonStats {
  const { name, messages, words, media, nightMessages, replyTimes } = tally
  const replyTime = median(replyTimes)
  const longestSilence: Silence | null = tally.silence && {
    start: new Date(tally.silence.start),
    end: new Date(tally.silence.end),
    days: Math.floor((tally.silence.end - tally.silence.start) / DAY),
  }
  return {
    name,
    messages,
    words,
    wordsPerMessage: tally.texts === 0 ? 0 : words / tally.texts,
    media,
    nightMessages,
    replies: replyTimes.length,
    medianReplySeconds: replyTime === null ? null : replyTime / 1000,
    longestSilence,
  }
}

/** Works out the numbers for every card. System lines never count as messages. */
export function computeWrapped(chat: ParsedChat, period?: Period): WrappedStats {
  const sent = chat.messages.filter(
    (message): message is Message & { author: string } => message.author !== null,
  )
  const yearSet = new Set<number>()
  let lastAt = 0
  for (const { timestamp } of sent) {
    yearSet.add(timestamp.getUTCFullYear())
    lastAt = Math.max(lastAt, timestamp.getTime())
  }
  const years = [...yearSet].toSorted((a, b) => b - a)
  const chosen = period ?? defaultPeriod(years, lastAt)

  const tallies = new Map<string, PersonTally>()
  const days = new Map<number, number>()
  const emojis = new Map<string, number>()
  const words = new Map<string, number>()
  const mediaByType = newMediaCounts()
  const counts = emptyCounts()
  let deleted = 0
  let previous: { author: string; at: number } | null = null

  for (const { author, timestamp, kind, mediaType, text } of sent) {
    if (chosen !== 'all' && timestamp.getUTCFullYear() !== chosen) continue
    const at = timestamp.getTime()
    const hour = timestamp.getUTCHours()

    let person = tallies.get(author)
    if (!person) tallies.set(author, (person = newTally(author)))
    person.messages++
    counts.messages++
    addOne(days, Math.floor(at / DAY))
    if (hour < 4) person.nightMessages++
    if (hour >= 21 || hour === 0) counts.late++

    if (previous && previous.author !== author) {
      const gap = at - previous.at
      // Clocks going back can put a reply before the message it answers.
      if (gap >= 0 && gap < REPLY_LIMIT) person.replyTimes.push(gap)
    }
    previous = { author, at }

    if (person.lastAt !== null) {
      const longest = person.silence ? person.silence.end - person.silence.start : -1
      if (at - person.lastAt > longest) person.silence = { start: person.lastAt, end: at }
    }
    person.lastAt = at

    if (kind === 'deleted') deleted++
    if (kind === 'media') {
      person.media++
      counts.media++
      mediaByType[mediaType ?? 'other']++
    }

    // Media has text when it was sent with a caption.
    if (text === '') continue
    const content = stripUrls(text)
    const found = splitWords(content)
    person.words += found.length
    if (found.length > 0) person.texts++
    countText(counts, content, found.length)
    for (const emoji of findEmojis(content)) addOne(emojis, emoji)
    for (const word of found) {
      const topWord = toTopWord(word)
      if (topWord !== null) addOne(words, topWord)
    }
  }

  // Names would give people away on a card that is meant to hide them.
  for (const name of chat.participants) {
    for (const part of splitWords(name.toLowerCase())) words.delete(part)
  }

  const people = [...tallies.values()].map(toPersonStats)
  const busiest = peak(days)
  const hours = new Map<number, number>()
  if (busiest) {
    for (const { timestamp } of sent) {
      if (Math.floor(timestamp.getTime() / DAY) === busiest.key) {
        addOne(hours, timestamp.getUTCHours())
      }
    }
  }

  return {
    period: chosen,
    years,
    totals: {
      messages: counts.messages,
      words: counts.words,
      media: counts.media,
      mediaByType,
      mediaTypesKnown: !(
        chat.format === 'android' &&
        counts.media > 0 &&
        mediaByType.other === counts.media
      ),
      deleted,
      activeDays: days.size,
    },
    people: people.toSorted((a, b) => b.messages - a.messages),
    yapper: pickWinner(people, (person) => person.messages, {
      rule: 'more words',
      score: (person) => person.words,
    }),
    fastestReplier: pickWinner(
      people.filter((person) => person.replies >= MIN_REPLIES),
      (person) => -(person.medianReplySeconds ?? Infinity),
      { rule: 'more replies', score: (person) => person.replies },
    ),
    ghost: pickWinner(
      people.filter((person) => (person.longestSilence?.days ?? 0) >= 1),
      (person) => person.longestSilence?.days ?? 0,
      { rule: 'fewer messages', score: (person) => -person.messages },
    ),
    nightOwl: pickWinner(
      people.filter((person) => person.nightMessages > 0),
      (person) => person.nightMessages,
      {
        rule: 'bigger share of their messages',
        score: (person) => person.nightMessages / person.messages,
      },
    ),
    peakDay: busiest && {
      date: new Date(busiest.key * DAY),
      messages: busiest.count,
      peakHour: peak(hours)?.key ?? 0,
    },
    topEmojis: top(emojis),
    topWords: top(words),
    personality: pickPersonality(counts),
  }
}
