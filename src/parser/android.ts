import {
  clean,
  LEADING_MARKS,
  parseChat,
  splitAuthor,
  STAMP,
  type Content,
  type ExportFormat,
  type ParseOptions,
} from './chat.ts'
import { attachmentType } from './media.ts'
import type { ParsedChat } from './types.ts'

/*
 * Android does not mark the text WhatsApp wrote itself, so someone typing
 * "<Media omitted>" looks the same as the real thing. Matching the exact
 * wording and capitals keeps that rare.
 */
// The look-behind stops a long blank message being read again from every space in it.
const EDITED = /(?<!\s)\s*<This message was edited>$/
const OMITTED = /^<Media omitted>(?:\n|$)/
const ATTACHED = /^([^\n]+\.\w+) \(file attached\)(?:\n|$)/
const DELETED = /^(?:This message was deleted|You deleted this message)\.?$/

/*
 * System lines have no "Name:" part, but a group name can contain a colon, as in
 * 'Maya changed the group name to "Trip: 2027"'. The text before the colon then
 * holds one of WhatsApp's verbs and a quote that has not been closed.
 */
const SYSTEM_BEFORE_COLON = / (?:created|changed|added|removed) [^\n]*["“][^"”]*$/

function classify(body: string): Content {
  const { author, content } = splitAuthor(body)
  if (author === null || SYSTEM_BEFORE_COLON.test(author)) {
    return { author: null, kind: 'system', text: clean(body) }
  }

  const text = clean(content).replace(EDITED, '')
  if (DELETED.test(text)) return { author, kind: 'deleted', text: '' }

  // The caption, if there is one, is on the lines below the placeholder.
  const omitted = OMITTED.exec(text)
  if (omitted) {
    // Android does not say what kind of media was left out.
    const caption = text.slice(omitted[0].length).trim()
    return { author, kind: 'media', text: caption, mediaType: 'other' }
  }
  const attached = ATTACHED.exec(text)
  if (attached) {
    const caption = text.slice(attached[0].length).trim()
    return { author, kind: 'media', text: caption, mediaType: attachmentType(attached[1] ?? '') }
  }
  return { author, kind: 'text', text }
}

export const androidFormat: ExportFormat = {
  name: 'android',
  /** For example "21/12/2026, 19:30 - ". */
  header: new RegExp(`^${LEADING_MARKS}${STAMP}\\s-(?:\\s|$)`, 'i'),
  classify,
}

export function parseAndroid(input: string, options?: ParseOptions): ParsedChat {
  return parseChat(input, androidFormat, options)
}
