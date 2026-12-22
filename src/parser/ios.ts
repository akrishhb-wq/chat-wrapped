import {
  couldBeDate,
  detectDateOrder,
  localeDateOrder,
  toTimeOfDay,
  toUtcDay,
  type DateNumbers,
} from './dates.ts'
import type { MediaType, Message, ParsedChat } from './types.ts'

export interface ParseOptions {
  /** Used only when the dates could be read two ways. Defaults to the browser's locale. */
  locale?: string
}

interface RawEntry {
  date: DateNumbers
  time: number
  body: string
}

/**
 * The start of a message, for example "[21/12/2026, 7:30:15 PM] ".
 * Hidden marks, a date with / . or - between the numbers, a time with optional
 * seconds, then an optional AM or PM in any case, with or without dots.
 */
const HEADER =
  /^[\u200e\u200f\u202a-\u202e\ufeff]*\[(\d{1,4})[./-](\d{1,2})[./-](\d{1,4}),?\s(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?(?:\s?([ap])\.?\s?m\.?)?\]\s?/i

// Direction marks and byte order marks. The zero-width joiner stays, because emojis need it.
const INVISIBLE = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g

/*
 * WhatsApp puts a hidden mark (U+200E) before text it wrote itself. Requiring
 * it means someone typing "image omitted" still counts as a normal message.
 */
const EDITED = /\s*\u200e<This message was edited>$/i
const OMITTED =
  /\u200e(image|video note|video|audio|sticker|gif|document|contact card) omitted\s*$/i
const ATTACHED = /\u200e<attached: ([^>]+)>\s*$/i
const DELETED = /^\u200e(?:this message was deleted|you deleted this message)/i
const SYSTEM = new RegExp(
  [
    '^\u200e(?:messages and calls are end-to-end encrypted',
    'messages to this (?:chat|group) are',
    '(?:missed )?(?:group )?(?:voice|video) call',
    '[^\\n]+ (?:created (?:this |the )?(?:group|community)',
    'added ',
    'removed ',
    'left$',
    'joined ',
    'changed ',
    'turned (?:on|off) ',
    'pinned a message',
    'reset this group',
    '(?:is|are) now an admin',
    '(?:is|are) no longer an admin))',
  ].join('|'),
  'i',
)

const OMITTED_TYPES: Record<string, MediaType> = {
  image: 'image',
  video: 'video',
  'video note': 'video',
  audio: 'audio',
  sticker: 'sticker',
  gif: 'gif',
  document: 'document',
}

const clean = (text: string) => text.replace(INVISIBLE, '')

function attachmentType(fileName: string): MediaType {
  // iPhone file names say what they are, for example "00000012-STICKER-2026-12-21.webp".
  if (/-STICKER-|\.webp$/i.test(fileName)) return 'sticker'
  if (/-GIF-|\.gif$/i.test(fileName)) return 'gif'
  if (/\.(?:jpe?g|png|heic)$/i.test(fileName)) return 'image'
  if (/\.(?:mp4|mov|3gp)$/i.test(fileName)) return 'video'
  if (/\.(?:opus|m4a|mp3|aac|ogg)$/i.test(fileName)) return 'audio'
  if (/\.vcf$/i.test(fileName)) return 'other'
  return 'document'
}

function readHeader(line: string): RawEntry | null {
  const match = HEADER.exec(line)
  if (!match) return null
  const [header, first, second, third, hour, minute, seconds, half] = match
  const date: DateNumbers = [Number(first), Number(second), Number(third)]
  const time = toTimeOfDay(
    Number(hour),
    Number(minute),
    Number(seconds ?? 0),
    half === undefined ? null : half.toLowerCase() === 'p' ? 'p' : 'a',
  )
  if (time === null || !couldBeDate(date)) return null
  return { date, time, body: line.slice(header.length) }
}

/** Splits the file into messages. Lines without a header belong to the message above. */
function readEntries(input: string): { entries: RawEntry[]; skipped: number } {
  const entries: RawEntry[] = []
  let current: RawEntry | undefined
  let skipped = 0
  for (const line of input.split(/\r?\n/)) {
    const entry = readHeader(line)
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

function splitAuthor(body: string): { author: string | null; content: string } {
  const match = /^([^\n]+?):(?: |(?=\n|$))/.exec(body)
  if (!match?.[1]) return { author: null, content: body }
  // People who are not in the phone's contacts are written as "~ Name".
  const author = clean(match[1]).replace(/^~\s*/, '').trim()
  return author === ''
    ? { author: null, content: body }
    : { author, content: body.slice(match[0].length) }
}

function classify(body: string): Pick<Message, 'author' | 'kind' | 'text' | 'mediaType'> {
  const { author, content } = splitAuthor(body)
  if (author === null || SYSTEM.test(content)) {
    return { author: null, kind: 'system', text: clean(content) }
  }
  if (DELETED.test(content)) return { author, kind: 'deleted', text: '' }

  const omitted = OMITTED.exec(content)
  const attached = omitted ? null : ATTACHED.exec(content)
  const placeholder = omitted ?? attached
  if (placeholder) {
    const mediaType = omitted
      ? (OMITTED_TYPES[omitted[1]?.toLowerCase() ?? ''] ?? 'other')
      : attachmentType(attached?.[1] ?? '')
    const caption = clean(content.slice(0, placeholder.index)).trim()
    return { author, kind: 'media', text: caption, mediaType }
  }
  return { author, kind: 'text', text: clean(content.replace(EDITED, '')) }
}

export function parseIos(input: string, options: ParseOptions = {}): ParsedChat {
  const warnings: string[] = []
  const { entries, skipped: unreadable } = readEntries(input)
  let skipped = unreadable

  const detected = detectDateOrder(entries.map((entry) => entry.date))
  const dateOrder = detected ?? localeDateOrder(options.locale)

  const messages: Message[] = []
  const participants = new Set<string>()
  for (const entry of entries) {
    const day = toUtcDay(entry.date, dateOrder)
    if (day === null) {
      skipped++
      continue
    }
    const message = classify(entry.body)
    if (message.author !== null) participants.add(message.author)
    messages.push({ id: messages.length, timestamp: new Date(day + entry.time), ...message })
  }

  if (entries.length === 0) {
    warnings.push('No messages found.')
  } else if (detected === null) {
    const example = { DMY: 'day first', MDY: 'month first', YMD: 'year first' }[dateOrder]
    warnings.push(`The dates could be read two ways. We read them as ${example}.`)
  }
  if (skipped > 0) {
    warnings.push(`Skipped ${skipped} ${skipped === 1 ? 'line' : 'lines'} we could not read.`)
  }

  return { messages, participants: [...participants], format: 'ios', dateOrder, warnings }
}
