import {
  couldBeDate,
  detectDateOrder,
  localeDateOrder,
  toTimeOfDay,
  toUtcDay,
  type DateNumbers,
} from './dates.ts'
import type { Message, ParsedChat } from './types.ts'

export interface ParseOptions {
  /** Used only when the dates could be read two ways. Defaults to the browser's locale. */
  locale?: string
  /** Called now and then with how much is done, from 0 to 1. */
  onProgress?: (done: number) => void
}

/** The parts of a message that depend on how each phone writes its exports. */
export type Content = Pick<Message, 'author' | 'kind' | 'text' | 'mediaType'>

export interface ExportFormat {
  name: ParsedChat['format']
  /** Matches the start of a message. Its groups must be the ones in STAMP. */
  header: RegExp
  classify: (body: string) => Content
}

interface RawEntry {
  date: DateNumbers
  time: number
  body: string
}

/** Hidden marks that can come before a header. For use inside a RegExp. */
export const LEADING_MARKS = '[\\u200e\\u200f\\u202a-\\u202e\\ufeff]*'

/**
 * A date and time, for example "21/12/2026, 7:30:15 PM". For use inside a RegExp.
 * A date with / . or - between the numbers, a time with optional seconds, then
 * an optional AM or PM in any case, with or without dots.
 */
export const STAMP =
  '(\\d{1,4})[./-](\\d{1,2})[./-](\\d{1,4}),?\\s(\\d{1,2})[:.](\\d{2})(?:[:.](\\d{2}))?(?:\\s?([ap])\\.?\\s?m\\.?)?'

/** How many lines or messages to read between progress updates. */
const PROGRESS_STEP = 10_000

// Direction marks and byte order marks. The zero-width joiner stays, because emojis need it.
const INVISIBLE = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g

export const clean = (text: string) => text.replace(INVISIBLE, '')

function readHeader(line: string, header: RegExp): RawEntry | null {
  const match = header.exec(line)
  if (!match) return null
  const [matched, first, second, third, hour, minute, seconds, half] = match
  const date: DateNumbers = [Number(first), Number(second), Number(third)]
  const time = toTimeOfDay(
    Number(hour),
    Number(minute),
    Number(seconds ?? 0),
    half === undefined ? null : half.toLowerCase() === 'p' ? 'p' : 'a',
  )
  if (time === null || !couldBeDate(date)) return null
  return { date, time, body: line.slice(matched.length) }
}

/** Splits the file into messages. Lines without a header belong to the message above. */
function readEntries(
  input: string,
  header: RegExp,
  onProgress: (done: number) => void,
): { entries: RawEntry[]; skipped: number } {
  const entries: RawEntry[] = []
  let current: RawEntry | undefined
  let skipped = 0
  const lines = input.split(/\r?\n/)
  for (const [index, line] of lines.entries()) {
    if (index % PROGRESS_STEP === 0) onProgress(index / lines.length)
    const entry = readHeader(line, header)
    if (entry) {
      current = entry
      entries.push(entry)
    } else if (current) {
      current.body += `\n${line}`
    } else if (clean(line).trim() !== '') {
      skipped++
    }
  }
  // The file's own final line break is not part of the last message.
  if (current) current.body = current.body.replace(/\n$/, '')
  return { entries, skipped }
}

export function splitAuthor(body: string): { author: string | null; content: string } {
  const match = /^([^\n]+?):(?: |(?=\n|$))/.exec(body)
  if (!match?.[1]) return { author: null, content: body }
  // People who are not in the phone's contacts are written as "~ Name".
  const author = clean(match[1]).replace(/^~\s*/, '').trim()
  return author === ''
    ? { author: null, content: body }
    : { author, content: body.slice(match[0].length) }
}

export function parseChat(
  input: string,
  format: ExportFormat,
  options: ParseOptions = {},
): ParsedChat {
  const warnings: string[] = []
  // Finding the messages is about half the work, and reading them is the other half.
  const report = options.onProgress ?? (() => {})
  const { entries, skipped: unreadable } = readEntries(input, format.header, (done) =>
    report(done / 2),
  )
  let skipped = unreadable

  const detected = detectDateOrder(entries.map((entry) => entry.date))
  const dateOrder = detected ?? localeDateOrder(options.locale)

  const messages: Message[] = []
  const participants = new Set<string>()
  for (const [index, entry] of entries.entries()) {
    if (index % PROGRESS_STEP === 0) report(0.5 + index / entries.length / 2)
    const day = toUtcDay(entry.date, dateOrder)
    if (day === null) {
      skipped++
      continue
    }
    const content = format.classify(entry.body)
    if (content.author !== null) participants.add(content.author)
    messages.push({ id: messages.length, timestamp: new Date(day + entry.time), ...content })
  }

  report(1)

  if (entries.length === 0) {
    warnings.push('No messages found.')
  } else if (detected === null) {
    const example = { DMY: 'day first', MDY: 'month first', YMD: 'year first' }[dateOrder]
    warnings.push(`The dates could be read two ways. We read them as ${example}.`)
  }
  if (skipped > 0) {
    warnings.push(`Skipped ${skipped} ${skipped === 1 ? 'line' : 'lines'} we could not read.`)
  }

  return { messages, participants: [...participants], format: format.name, dateOrder, warnings }
}
