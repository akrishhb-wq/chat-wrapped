import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  createSampleChat,
  formatSampleChat,
  QUIET_END,
  QUIET_PERSON,
  QUIET_START,
  summariseSampleChat,
} from '../scripts/sample-chat.ts'

const events = createSampleChat()
const fixture = (name: string) =>
  readFileSync(new URL(`../src/fixtures/${name}`, import.meta.url), 'utf8')

const HEADERS = {
  ios: /^\u200e?\[\d{2}\/\d{2}\/\d{4}, \d{1,2}:\d{2}:\d{2}\u202f[AP]M\] /gm,
  android: /^\d{2}\/\d{2}\/\d{4}, \d{2}:\d{2} - /gm,
  'android-us': /^\d{1,2}\/\d{1,2}\/\d{2}, \d{1,2}:\d{2}\u202f[AP]M - /gm,
} as const

describe('sample chats', () => {
  it('are the same on every run', () => {
    expect(createSampleChat()).toEqual(events)
  })

  it.each(['ios', 'android', 'android-us'] as const)(
    '%s: every event has one timestamp header',
    (format) => {
      expect(formatSampleChat(events, format).match(HEADERS[format])).toHaveLength(events.length)
    },
  )

  it.each(['ios', 'android', 'android-us'] as const)(
    '%s: the committed file matches the generator',
    (format) => {
      expect(fixture(`sample-${format}.txt`)).toBe(formatSampleChat(events, format))
    },
  )

  it('covers the tricky cases with five people', () => {
    const summary = summariseSampleChat(events)
    expect(JSON.parse(fixture('sample-expected.json'))).toEqual(summary)
    expect(Object.keys(summary.perPerson)).toHaveLength(5)
    for (const key of ['system', 'media', 'deleted', 'multiline', 'night'] as const) {
      expect(summary[key]).toBeGreaterThan(0)
    }
  })

  it('has one person go quiet for seven weeks', () => {
    const duringSilence = events.filter(
      (event) => event.author === QUIET_PERSON && event.at >= QUIET_START && event.at < QUIET_END,
    )
    expect(duringSilence).toHaveLength(0)
  })

  it('stays in time order', () => {
    const times = events.map((event) => event.at)
    expect(times).toEqual(times.toSorted((a, b) => a - b))
  })
})
