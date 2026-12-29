import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createSampleChat, type SampleSummary } from '../scripts/sample-chat.ts'
import { parseIos } from '../src/parser/ios.ts'

const fixture = (name: string) =>
  readFileSync(new URL(`../src/fixtures/${name}`, import.meta.url), 'utf8')

const sample = fixture('sample-ios.txt')
const LRM = '\u200e'

/** Parses one message and returns it. */
function parseOne(line: string) {
  const chat = parseIos(line, { locale: 'en-AU' })
  expect(chat.messages).toHaveLength(1)
  return chat.messages[0]!
}

const say = (content: string) => parseOne(`[21/12/2026, 7:30:15 PM] Maya: ${content}`)

describe('parseIos with the sample chat', () => {
  const chat = parseIos(sample)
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

  it('finds the people and their message counts, without the group name', () => {
    const perPerson: Record<string, number> = {}
    for (const { author } of chat.messages) {
      if (author !== null) perPerson[author] = (perPerson[author] ?? 0) + 1
    }
    expect(perPerson).toEqual(expected.perPerson)
    expect(chat.participants.toSorted()).toEqual(Object.keys(expected.perPerson).toSorted())
  })

  it('recovers every message exactly', () => {
    const actual = chat.messages.map(({ timestamp, author, kind, text, mediaType }) => ({
      at: timestamp.getTime(),
      author,
      kind,
      text,
      media: mediaType,
    }))
    expect(actual).toEqual(createSampleChat().map((event) => ({ media: undefined, ...event })))
  })

  it('reads the dates as day first, with no warnings', () => {
    expect(chat).toMatchObject({ format: 'ios', dateOrder: 'DMY', warnings: [] })
  })
})

describe('parseIos timestamps', () => {
  const evening = '2026-12-21T19:30:15.000Z'

  it.each([
    ['12-hour', '[21/12/2026, 7:30:15 PM]', evening],
    ['narrow space', '[21/12/2026, 7:30:15\u202fPM]', evening],
    ['lower case', '[21/12/2026, 7:30:15 pm]', evening],
    ['dotted p.m.', '[21/12/2026, 7:30:15 p.m.]', evening],
    ['24-hour', '[21/12/2026, 19:30:15]', evening],
    ['no seconds', '[21/12/2026, 19:30]', '2026-12-21T19:30:00.000Z'],
    ['dots', '[21.12.26, 19:30:15]', evening],
    ['US order', '[12/21/26, 7:30:15 PM]', evening],
    ['year first', '[2026-12-21, 19:30:15]', evening],
    ['midnight', '[21/12/2026, 12:00:00 AM]', '2026-12-21T00:00:00.000Z'],
    ['hidden mark first', `${LRM}[21/12/2026, 7:30:15 PM]`, evening],
    ['byte order mark first', '\ufeff[21/12/2026, 7:30:15 PM]', evening],
  ])('%s', (_name, stamp, expected) => {
    const message = parseOne(`${stamp} Maya: hi`)
    expect(message.timestamp.toISOString()).toBe(expected)
    expect(message).toMatchObject({ author: 'Maya', text: 'hi' })
  })

  it('uses the locale and warns when the order is unclear', () => {
    const line = '[03/04/2026, 19:30:15] Maya: hi'
    const australian = parseIos(line, { locale: 'en-AU' })
    const american = parseIos(line, { locale: 'en-US' })
    expect(australian.messages[0]?.timestamp.getUTCMonth()).toBe(3)
    expect(american.messages[0]?.timestamp.getUTCMonth()).toBe(2)
    expect(australian.warnings).toEqual([expect.stringContaining('day first')])
    expect(american.warnings).toEqual([expect.stringContaining('month first')])
  })
})

describe('parseIos messages', () => {
  it('joins extra lines, keeping blank ones', () => {
    expect(say('Shopping list\r\n\r\nwater\r\n').text).toBe('Shopping list\n\nwater')
  })

  it('treats an impossible timestamp as part of the message above', () => {
    expect(say('look\n[99/99/2026, 7:30:15 PM] odd').text).toBe(
      'look\n[99/99/2026, 7:30:15 PM] odd',
    )
  })

  it('keeps colons, empty messages and joined emojis', () => {
    expect(say('meeting at 9: north gate').text).toBe('meeting at 9: north gate')
    expect(say('')).toMatchObject({ author: 'Maya', kind: 'text', text: '' })
    expect(say('👨‍👩‍👧').text).toBe('👨‍👩‍👧')
  })

  it('tidies names of people who are not saved contacts', () => {
    const stamp = '[21/12/2026, 7:30:15 PM]'
    expect(parseOne(`${stamp} ~\u202fRiver: hi`).author).toBe('River')
    expect(parseOne(`${stamp} \u202a+00 000 000\u202c: hi`).author).toBe('+00 000 000')
  })

  it('removes hidden marks and the edited label', () => {
    expect(say(`see you at 9 ${LRM}<This message was edited>`).text).toBe('see you at 9')
    expect(say('thanks @\u2068Jonah\u2069').text).toBe('thanks @Jonah')
  })

  it.each([
    ['image omitted', 'image'],
    ['video omitted', 'video'],
    ['video note omitted', 'video'],
    ['audio omitted', 'audio'],
    ['sticker omitted', 'sticker'],
    ['GIF omitted', 'gif'],
    ['document omitted', 'document'],
    ['Contact card omitted', 'other'],
    ['<attached: 00000001-PHOTO-2026-12-21-19-30-15.jpg>', 'image'],
    ['<attached: 00000002-AUDIO-2026-12-21-19-30-15.opus>', 'audio'],
    ['<attached: 00000003-STICKER-2026-12-21-19-30-15.webp>', 'sticker'],
    ['<attached: 00000004-notes.pdf>', 'document'],
  ])('reads "%s" as media', (placeholder, mediaType) => {
    expect(say(LRM + placeholder)).toMatchObject({ kind: 'media', text: '', mediaType })
  })

  it('keeps a caption', () => {
    expect(say(`the view\nfrom the top ${LRM}image omitted`)).toMatchObject({
      kind: 'media',
      text: 'the view\nfrom the top',
    })
  })

  it.each([
    ['after', `the view ${LRM}image omitted ${LRM}<This message was edited>`],
    ['before', `the view ${LRM}<This message was edited> ${LRM}image omitted`],
  ])('keeps an edited caption with the label %s the placeholder', (_place, content) => {
    expect(say(content)).toMatchObject({ kind: 'media', text: 'the view', mediaType: 'image' })
  })

  it('finds deleted messages', () => {
    expect(say(`${LRM}This message was deleted.`)).toMatchObject({ kind: 'deleted', text: '' })
    expect(say(`${LRM}You deleted this message.`).kind).toBe('deleted')
  })

  it.each([
    'Messages and calls are end-to-end encrypted.',
    'Maya added Jonah',
    'Jonah left',
    'Maya changed the group name to "Trip: 2027"',
    'Missed voice call',
    'Your security code with Maya changed. Tap to learn more.',
    "You're now an admin",
    'You’re no longer an admin',
  ])('reads "%s" as a system line', (text) => {
    expect(say(LRM + text)).toMatchObject({ author: null, kind: 'system', text })
  })

  it('does not take a group name with a colon for a person', () => {
    const line = `[21/12/2026, 7:30:15 PM] Trip: 2027: ${LRM}Maya added Jonah`
    expect(parseOne(line)).toMatchObject({ author: null, kind: 'system', text: 'Maya added Jonah' })
  })

  it('does not mistake typed text for WhatsApp text', () => {
    for (const text of [
      'image omitted',
      'This message was deleted.',
      'Jonah left',
      'Leo added 2',
      "You're now an admin",
      'Trip: 2027: Maya added Jonah',
    ]) {
      expect(say(text)).toMatchObject({ author: 'Maya', kind: 'text', text })
    }
  })
})

describe('parseIos with damaged files', () => {
  it('skips unreadable lines and says how many, without quoting them', () => {
    const chat = parseIos(`secret one\nsecret two\n\n${sample}`)
    expect(chat.messages).toHaveLength(parseIos(sample).messages.length)
    expect(chat.warnings).toEqual(['Skipped 2 lines we could not read.'])
  })

  it('skips a message whose date does not fit the rest of the chat', () => {
    const chat = parseIos(
      [
        '[21/12/2026, 19:30:15] Maya: one',
        '[22/12/2026, 19:30:15] Maya: two',
        '[12/25/2026, 19:30:15] Maya: three',
      ].join('\n'),
    )
    expect(chat.messages.map((message) => message.text)).toEqual(['one', 'two'])
    expect(chat.warnings).toEqual(['Skipped 1 line we could not read.'])
  })

  it.each(['', '\n\n', 'not a chat'])('does not throw on %j', (input) => {
    const chat = parseIos(input)
    expect(chat.messages).toEqual([])
    expect(chat.warnings[0]).toBe('No messages found.')
  })
})

it('parses 200,000 messages in under 3 seconds', () => {
  const copies = Math.ceil(200_000 / parseIos(sample).messages.length)
  const big = sample.repeat(copies)
  const start = performance.now()
  const chat = parseIos(big)
  const elapsed = performance.now() - start
  expect(chat.messages.length).toBeGreaterThanOrEqual(200_000)
  expect(elapsed).toBeLessThan(3000)
})
