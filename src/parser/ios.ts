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
import type { MediaType, ParsedChat } from './types.ts'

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
    "you['’]re (?:now|no longer) an admin",
    '[^\\n]+ (?:created (?:this |the )?(?:group|community)',
    'added ',
    'removed ',
    'left$',
    'joined ',
    'changed(?: |\\. )',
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

/*
 * System lines start with the group's name, which can hold a colon of its own, as
 * in "Trip: 2027: Maya added Jonah". The hidden mark shows where the name ends.
 */
const GROUP_NAME = /^[^\n]+?: (?=\u200e)/

function classify(body: string): Content {
  const afterGroupName = body.replace(GROUP_NAME, '')
  if (SYSTEM.test(afterGroupName)) {
    return { author: null, kind: 'system', text: clean(afterGroupName) }
  }

  const { author, content: labelled } = splitAuthor(body)
  const content = labelled.replace(EDITED, '')
  if (author === null) {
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
    // The edited label could also come before the placeholder.
    const beforePlaceholder = content.slice(0, placeholder.index).trimEnd()
    const caption = clean(beforePlaceholder.replace(EDITED, '')).trim()
    return { author, kind: 'media', text: caption, mediaType }
  }
  return { author, kind: 'text', text: clean(content) }
}

export const iosFormat: ExportFormat = {
  name: 'ios',
  /** For example "[21/12/2026, 7:30:15 PM] ". */
  header: new RegExp(`^${LEADING_MARKS}\\[${STAMP}\\]\\s?`, 'i'),
  classify,
}

export function parseIos(input: string, options?: ParseOptions): ParsedChat {
  return parseChat(input, iosFormat, options)
}
