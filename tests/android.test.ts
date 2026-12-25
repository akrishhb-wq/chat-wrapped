import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createSampleChat, type SampleSummary } from '../scripts/sample-chat.ts'
import { parseAndroid } from '../src/parser/android.ts'

const fixture = (name: string) =>
  readFileSync(new URL(`../src/fixtures/${name}`, import.meta.url), 'utf8')

const LRM = '\u200e'
const MINUTE = 60_000

/** Parses one message and returns it. */
function parseOne(line: string) {
  const chat = parseAndroid(line, { locale: 'en-AU' })
  expect(chat.messages).toHaveLength(1)
  return chat.messages[0]!
}

const line = (body: string) => parseOne(`21/12/2026, 19:30 - ${body}`)
const say = (content: string) => line(`Maya: ${content}`)

describe.each([
  ['sample-android.txt', 'DMY'],
  ['sample-android-us.txt', 'MDY'],
])('parseAndroid with %s', (name, dateOrder) => {
  const chat = parseAndroid(fixture(name))
  const expected = JSON.parse(fixture('sample-expected.json')) as SampleSummary
  const count = (kind: string) => chat.messages.filter((message) => message.kind === kind).length

  it('matches the expected totals', () => {
    expect(chat.messages.length - count('system')).toBe(expected.messages)
    expect(count('system')).toBe(expected.system)
    expect(count('media')).toBe(expected.media)
    expect(count('deleted')).toBe(expected.deleted)
    expect(chat.messages.filter((message) => message.text.includes('\n'))).toHaveLength(
      expected.multiline,
    )
    expect(
      chat.messages.filter((message) => message.author && message.timestamp.getUTCHours() < 4),
    ).toHaveLength(expected.night)
  })

  it('finds the people and their message counts', () => {
    const perPerson: Record<string, number> = {}
    for (const { author } of chat.messages) {
      if (author !== null) perPerson[author] = (perPerson[author] ?? 0) + 1
    }
    expect(perPerson).toEqual(expected.perPerson)
    expect(chat.participants.toSorted()).toEqual(Object.keys(expected.perPerson).toSorted())
  })

  it('recovers every message, to the minute', () => {
    const actual = chat.messages.map(({ timestamp, author, kind, text }) => ({
      at: timestamp.getTime(),
      author,
      kind,
      text,
    }))
    expect(actual).toEqual(
      createSampleChat().map(({ at, author, kind, text }) => ({
        at: Math.floor(at / MINUTE) * MINUTE,
        author,
        kind,
        text,
      })),
    )
  })

  it('works out the date order, with no warnings', () => {
    expect(chat).toMatchObject({ format: 'android', dateOrder, warnings: [] })
  })
})

describe('parseAndroid timestamps', () => {
  const evening = '2026-12-21T19:30:00.000Z'

  it.each([
    ['24-hour', '21/12/2026, 19:30', evening],
    ['US', '12/21/26, 7:30 PM', evening],
    ['narrow space', '12/21/26, 7:30\u202fPM', evening],
    ['lower case', '21/12/2026, 7:30 pm', evening],
    ['dotted p.m.', '21/12/2026, 7:30 p.m.', evening],
    ['dots', '21.12.26, 19:30', evening],
    ['year first', '2026-12-21, 19:30', evening],
    ['midnight', '12/21/26, 12:00 AM', '2026-12-21T00:00:00.000Z'],
    ['byte order mark first', '\ufeff21/12/2026, 19:30', evening],
  ])('%s', (_name, stamp, expected) => {
    const message = parseOne(`${stamp} - Maya: hi`)
    expect(message.timestamp.toISOString()).toBe(expected)
    expect(message).toMatchObject({ author: 'Maya', text: 'hi' })
  })
})

describe('parseAndroid messages', () => {
  it('joins extra lines, keeping blank ones and dashes', () => {
    expect(say('Plan\r\n\r\n- meet 8:30\r\n21/12 - lunch\r\n').text).toBe(
      'Plan\n\n- meet 8:30\n21/12 - lunch',
    )
  })

  it('keeps colons, dashes and empty messages', () => {
    expect(say('meeting at 9: north gate').text).toBe('meeting at 9: north gate')
    expect(line('Leo - work: hi')).toMatchObject({ author: 'Leo - work', text: 'hi' })
    expect(say('')).toMatchObject({ author: 'Maya', kind: 'text', text: '' })
  })

  it('removes the edited label', () => {
    expect(say('see you at 9 <This message was edited>').text).toBe('see you at 9')
  })

  it('removes the edited label from a caption', () => {
    const content = 'IMG-20261221-WA0001.jpg (file attached)\nthe view <This message was edited>'
    expect(say(content)).toMatchObject({ kind: 'media', text: 'the view', mediaType: 'image' })
  })

  it.each([
    ['<Media omitted>', 'other'],
    [`${LRM}IMG-20261221-WA0001.jpg (file attached)`, 'image'],
    ['VID-20261221-WA0002.mp4 (file attached)', 'video'],
    ['PTT-20261221-WA0003.opus (file attached)', 'audio'],
    ['STK-20261221-WA0004.webp (file attached)', 'sticker'],
    ['walk notes.pdf (file attached)', 'document'],
    ['Jonah.vcf (file attached)', 'other'],
  ])('reads "%s" as media', (placeholder, mediaType) => {
    expect(say(placeholder)).toMatchObject({ kind: 'media', text: '', mediaType })
    expect(say(`${placeholder}\nthe view\nfrom the top`)).toMatchObject({
      kind: 'media',
      text: 'the view\nfrom the top',
      mediaType,
    })
  })

  it('finds deleted messages', () => {
    expect(say('This message was deleted')).toMatchObject({ kind: 'deleted', text: '' })
    expect(say('You deleted this message.').kind).toBe('deleted')
  })

  it.each([
    'Messages and calls are end-to-end encrypted.',
    'Maya added Jonah',
    'Jonah left',
    'Maya changed the group name to "Trip: 2027"',
    'Maya changed the group name from "Trip: 2026" to "Trip: 2027"',
    'Maya created group "Trip: 2027"',
  ])('reads %j as a system line', (text) => {
    expect(line(text)).toMatchObject({ author: null, kind: 'system', text })
  })

  it('does not mistake typed text for WhatsApp text', () => {
    for (const text of [
      'it said <Media omitted>',
      'this message was deleted',
      'This message was deleted by who?',
      'Leo changed the name to "Trip: 2027"',
    ]) {
      expect(say(text)).toMatchObject({ author: 'Maya', kind: 'text', text })
    }
  })
})
