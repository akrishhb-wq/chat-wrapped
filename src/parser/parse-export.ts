import { parseChat, type ParseOptions } from './chat.ts'
import { detectFormat } from './detect.ts'
import { iosFormat } from './ios.ts'
import type { ParsedChat } from './types.ts'

/** Reads the text of an iPhone or Android export. */
export function parseText(input: string, options?: ParseOptions): ParsedChat {
  // With no messages to find, either format gives the same "No messages found" result.
  return parseChat(input, detectFormat(input) ?? iosFormat, options)
}
