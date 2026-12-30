import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { parseExport, parseText } from '../src/parser/parse-export.ts'
import { ExportFileError } from '../src/parser/zip.ts'

const fixture = (name: string) =>
  readFileSync(new URL(`../src/fixtures/${name}`, import.meta.url), 'utf8')

const IOS_LINE = '[21/12/2026, 19:30:15] Maya: hi'
const ANDROID_LINE = '21/12/2026, 19:30 - Maya: hi'

describe('parseText', () => {
  it.each([
    ['sample-ios.txt', 'ios', 'DMY'],
    ['sample-android.txt', 'android', 'DMY'],
    ['sample-android-us.txt', 'android', 'MDY'],
  ])('works out the format of %s', (name, format, dateOrder) => {
    expect(parseText(fixture(name))).toMatchObject({ format, dateOrder, warnings: [] })
  })

  it('is not fooled by a message pasted from the other phone', () => {
    const ios = parseText(`${IOS_LINE}\n${ANDROID_LINE}\n${IOS_LINE}`)
    expect(ios.format).toBe('ios')
    expect(ios.messages.map((message) => message.text)).toEqual([`hi\n${ANDROID_LINE}`, 'hi'])
    expect(parseText(`${ANDROID_LINE}\n${IOS_LINE}\n${ANDROID_LINE}`).format).toBe('android')
  })

  it('looks past a long run of unreadable lines', () => {
    const chat = parseText(`${'junk\n'.repeat(80)}${ANDROID_LINE}`)
    expect(chat.format).toBe('android')
    expect(chat.messages).toHaveLength(1)
    expect(chat.warnings).toEqual(['Skipped 80 lines we could not read.'])
  })

  it.each(['', '\n\n', 'not a chat'])('does not throw on %j', (input) => {
    const chat = parseText(input)
    expect(chat.messages).toEqual([])
    expect(chat.warnings[0]).toBe('No messages found.')
  })

  it('parses 200,000 Android messages in under 3 seconds', () => {
    const sample = fixture('sample-android.txt')
    const big = sample.repeat(Math.ceil(200_000 / parseText(sample).messages.length))
    const start = performance.now()
    const chat = parseText(big)
    const elapsed = performance.now() - start
    expect(chat.messages.length).toBeGreaterThanOrEqual(200_000)
    expect(elapsed).toBeLessThan(3000)
  })
})

describe('parseExport', () => {
  const encode = (text: string) => new TextEncoder().encode(text).buffer

  function zipOf(files: Record<string, string>): Promise<ArrayBuffer> {
    const zip = new JSZip()
    for (const [name, content] of Object.entries(files)) zip.file(name, content)
    return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' })
  }

  it('reads a text file', async () => {
    const sample = fixture('sample-ios.txt')
    expect(await parseExport(encode(sample))).toEqual(parseText(sample))
  })

  it.each([
    ['_chat.txt', 'sample-ios.txt'],
    ['WhatsApp Chat with Sunday Hikers.txt', 'sample-android.txt'],
    ['WhatsApp Chat - Sunday Hikers/_chat.txt', 'sample-ios.txt'],
    ['chat.TXT', 'sample-android-us.txt'],
  ])('finds %s in a zip', async (name, sampleName) => {
    const sample = fixture(sampleName)
    const zip = await zipOf({ '00000001-PHOTO.jpg': 'not a real photo', [name]: sample })
    expect(await parseExport(zip)).toEqual(parseText(sample))
  })

  it.each([
    ['_chat.txt', IOS_LINE],
    ['WhatsApp Chat with Maya.txt', ANDROID_LINE],
  ])('picks %s over other text files', async (name, line) => {
    const zip = await zipOf({
      '__MACOSX/._chat.txt': 'junk',
      'a shared note.txt': 'junk',
      [name]: line,
      'z shared note.txt': 'junk',
    })
    expect((await parseExport(zip)).messages).toHaveLength(1)
  })

  it('explains when a zip has no chat or is empty', async () => {
    const message = 'There is no chat in this zip file.'
    for (const zip of [await zipOf({ 'photo.jpg': 'x' }), await zipOf({})]) {
      await expect(parseExport(zip)).rejects.toThrow(new ExportFileError(message))
    }
  })

  it('explains when a zip is damaged', async () => {
    const zip = await zipOf({ '_chat.txt': fixture('sample-ios.txt') })
    await expect(parseExport(zip.slice(0, zip.byteLength / 2))).rejects.toThrow(
      new ExportFileError('We could not open this zip file.'),
    )
  })

  it.each([IOS_LINE, ANDROID_LINE])('reads a very long blank message quickly: %s', (line) => {
    const blank = '\n'.repeat(65_000)
    const start = performance.now()
    const { messages } = parseText(`${line}${blank}bye`)
    expect(performance.now() - start).toBeLessThan(1000)
    expect(messages[0]?.text).toBe(`hi${blank}bye`)
  })

  it('does not throw on a file that is not a chat', async () => {
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 10, 13])
    expect((await parseExport(bytes.buffer)).messages).toEqual([])
  })
})
