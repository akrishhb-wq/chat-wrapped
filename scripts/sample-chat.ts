/**
 * Builds fake group chats and writes them in WhatsApp's export formats.
 * Every name and message is invented. The random numbers are seeded, so the
 * output is identical on every run.
 *
 * Times are "wall clock" times held in UTC, so the machine's time zone never
 * changes the output.
 */

export type SampleKind = 'text' | 'media' | 'deleted' | 'system'
export type SampleMedia = 'image' | 'video' | 'audio' | 'sticker'

export interface SampleEvent {
  at: number
  author: string | null
  kind: SampleKind
  text: string
  media?: SampleMedia
}

export type SampleFormat = 'ios' | 'android' | 'android-us'

export interface SampleSummary {
  messages: number
  system: number
  media: number
  deleted: number
  multiline: number
  night: number
  perPerson: Record<string, number>
}

export const GROUP_NAME = 'Sunday Hikers'
export const QUIET_PERSON = 'Tomas'
export const QUIET_START = Date.UTC(2026, 4, 4)
export const QUIET_END = Date.UTC(2026, 5, 22)

const START = Date.UTC(2025, 11, 21)
const DAYS = 365
const DAY = 86_400_000
const MINUTE = 60_000

const LRM = '\u200e'
const NARROW_SPACE = '\u202f'

const PEOPLE = [
  { name: 'Maya', weight: 34 },
  { name: 'Jonah', weight: 24 },
  { name: 'Priya S', weight: 20 },
  { name: 'Leo 🌿', weight: 14 },
  { name: QUIET_PERSON, weight: 8 },
] as const

const LINES = [
  'who is in for sunday?',
  'I am in',
  'running 10 min late sorry',
  'did anyone bring sunscreen last time',
  'the coffee place near the station is open again ☕',
  'haha that photo is terrible 😂',
  '😂😂😂',
  'can we start at 8:30 instead?',
  'meeting at 9: north gate',
  'I will drive, 3 spots left',
  'look at this trail https://example.com/trails/42',
  'my legs still hurt',
  'happy birthday!! 🎂🎉',
  'thanks everyone ❤️',
  'rain on saturday but sunday looks fine',
  'ok booked the table for 5',
  'nice one 👍🏽',
  'which train are you getting?',
  'the 7:42 one',
  'left my hat in your car again',
  'team flag for the trip 🇦🇺',
  'family dinner that night, sorry 👨‍👩‍👧',
]

const MULTILINE = [
  'Plan for sunday:\n- meet 8:30\n- walk to the lookout\n- lunch after',
  'Shopping list\n\nwater\nsnacks\nbandaids',
  'two options\n1. the coast walk\n2. the forest loop',
]

const NIGHT_LINES = ['anyone still up?', 'cannot sleep', 'why am I looking at tents at 2am 😭']

/** Small seeded generator (mulberry32). */
function createRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

function pick<T>(random: () => number, items: readonly T[]): T {
  const item = items[Math.floor(random() * items.length)]
  if (item === undefined) throw new Error('Cannot pick from an empty list')
  return item
}

function pickAuthor(random: () => number, at: number): string {
  const isQuiet = at >= QUIET_START && at < QUIET_END
  const pool = PEOPLE.filter((person) => !(isQuiet && person.name === QUIET_PERSON))
  let roll = random() * pool.reduce((sum, person) => sum + person.weight, 0)
  for (const person of pool) {
    roll -= person.weight
    if (roll < 0) return person.name
  }
  return PEOPLE[0].name
}

function createMessage(random: () => number, at: number): SampleEvent {
  const author = pickAuthor(random, at)
  const roll = random()
  if (roll < 0.08) {
    const media = pick(random, ['image', 'image', 'video', 'audio', 'sticker'] as const)
    return { at, author, kind: 'media', text: '', media }
  }
  if (roll < 0.1) return { at, author, kind: 'deleted', text: '' }
  if (roll < 0.14) return { at, author, kind: 'text', text: pick(random, MULTILINE) }
  return { at, author, kind: 'text', text: pick(random, LINES) }
}

export function createSampleChat(seed = 2026): SampleEvent[] {
  const random = createRandom(seed)
  const events: SampleEvent[] = [
    {
      at: START + 9 * 60 * MINUTE,
      author: null,
      kind: 'system',
      text: 'Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them.',
    },
    {
      at: START + 9 * 60 * MINUTE + MINUTE,
      author: null,
      kind: 'system',
      text: `Maya created group "${GROUP_NAME}"`,
    },
    {
      at: START + 9 * 60 * MINUTE + 2 * MINUTE,
      author: null,
      kind: 'system',
      text: 'Maya added Jonah',
    },
  ]

  for (let day = 0; day < DAYS; day++) {
    const dayStart = START + day * DAY
    const weekday = new Date(dayStart).getUTCDay()
    const conversations = weekday === 0 || weekday === 6 ? 2 : random() < 0.6 ? 1 : 0

    // Conversations start between 10:00 and 20:59, so they stay after the system lines.
    for (let i = 0; i < conversations; i++) {
      let at = dayStart + Math.floor((10 + random() * 11) * 60) * MINUTE
      const length = 3 + Math.floor(random() * 8)
      for (let j = 0; j < length; j++) {
        events.push(createMessage(random, at))
        at += Math.floor(5 + random() * 600) * 1000
      }
    }

    if (random() < 0.08) {
      const at = dayStart + 2 * 60 * MINUTE + Math.floor(random() * 3000) * 1000
      if (at > START + DAY) {
        const author = pick(random, ['Jonah', 'Jonah', 'Leo 🌿'] as const)
        events.push({ at, author, kind: 'text', text: pick(random, NIGHT_LINES) })
      }
    }
  }

  return events.sort((a, b) => a.at - b.at)
}

const pad = (value: number) => String(value).padStart(2, '0')

function twelveHour(date: Date, withSeconds: boolean): string {
  const hours = date.getUTCHours()
  const seconds = withSeconds ? `:${pad(date.getUTCSeconds())}` : ''
  const suffix = hours < 12 ? 'AM' : 'PM'
  return `${hours % 12 || 12}:${pad(date.getUTCMinutes())}${seconds}${NARROW_SPACE}${suffix}`
}

function formatIos(event: SampleEvent): string {
  const date = new Date(event.at)
  const day = `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}/${date.getUTCFullYear()}`
  const stamp = `[${day}, ${twelveHour(date, true)}]`

  if (event.kind === 'system') return `${stamp} ${GROUP_NAME}: ${LRM}${event.text}`
  if (event.kind === 'media') {
    return `${LRM}${stamp} ${event.author}: ${LRM}${event.media} omitted`
  }
  if (event.kind === 'deleted') {
    return `${LRM}${stamp} ${event.author}: ${LRM}This message was deleted.`
  }
  return `${stamp} ${event.author}: ${event.text}`
}

function formatAndroid(event: SampleEvent, us: boolean): string {
  const date = new Date(event.at)
  const day = date.getUTCDate()
  const month = date.getUTCMonth() + 1
  const year = date.getUTCFullYear()
  const stamp = us
    ? `${month}/${day}/${pad(year % 100)}, ${twelveHour(date, false)}`
    : `${pad(day)}/${pad(month)}/${year}, ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`

  if (event.kind === 'system') return `${stamp} - ${event.text}`
  if (event.kind === 'media') return `${stamp} - ${event.author}: <Media omitted>`
  if (event.kind === 'deleted') return `${stamp} - ${event.author}: This message was deleted`
  return `${stamp} - ${event.author}: ${event.text}`
}

export function formatSampleChat(events: readonly SampleEvent[], format: SampleFormat): string {
  const lines = events.map((event) =>
    format === 'ios' ? formatIos(event) : formatAndroid(event, format === 'android-us'),
  )
  return `${lines.join('\n')}\n`
}

/** The right answers for the generated chat, for the parser and stats tests to check against. */
export function summariseSampleChat(events: readonly SampleEvent[]): SampleSummary {
  const summary: SampleSummary = {
    messages: 0,
    system: 0,
    media: 0,
    deleted: 0,
    multiline: 0,
    night: 0,
    perPerson: {},
  }
  for (const event of events) {
    if (event.author === null) {
      summary.system++
      continue
    }
    summary.messages++
    summary.perPerson[event.author] = (summary.perPerson[event.author] ?? 0) + 1
    if (event.kind === 'media') summary.media++
    if (event.kind === 'deleted') summary.deleted++
    if (event.text.includes('\n')) summary.multiline++
    if (new Date(event.at).getUTCHours() < 4) summary.night++
  }
  return summary
}
