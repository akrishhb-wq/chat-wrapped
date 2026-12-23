import { parseChat, type ParseOptions } from './chat.ts'
import { detectFormat } from './detect.ts'
import { iosFormat } from './ios.ts'
import type { ParsedChat } from './types.ts'
import { isZip, readChatFromZip } from './zip.ts'

/** Reads the text of an iPhone or Android export. */
export function parseText(input: string, options?: ParseOptions): ParsedChat {
  // With no messages to find, either format gives the same "No messages found" result.
  return parseChat(input, detectFormat(input) ?? iosFormat, options)
}

/**
 * Reads the bytes of an exported .txt or .zip file. Zips are recognised by their
 * contents, so a renamed file still works. Odd lines become warnings. It only
 * rejects, with an ExportFileError, when a zip is damaged or has no chat in it.
 */
export async function parseExport(file: ArrayBuffer, options?: ParseOptions): Promise<ParsedChat> {
  const bytes = new Uint8Array(file)
  const chat = isZip(bytes) ? await readChatFromZip(bytes) : bytes
  return parseText(new TextDecoder().decode(chat), options)
}
