import { mkdirSync, writeFileSync } from 'node:fs'
import { createSampleChat, formatSampleChat, summariseSampleChat } from './sample-chat.ts'

const folder = new URL('../src/fixtures/', import.meta.url)
const formats = ['ios', 'android', 'android-us'] as const
const events = createSampleChat()

mkdirSync(folder, { recursive: true })
for (const format of formats) {
  writeFileSync(new URL(`sample-${format}.txt`, folder), formatSampleChat(events, format))
}

const summary = summariseSampleChat(events)
writeFileSync(new URL('sample-expected.json', folder), `${JSON.stringify(summary, null, 2)}\n`)
console.log(`Wrote ${formats.length} sample chats with ${summary.messages} messages each.`)
