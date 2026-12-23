import { androidFormat } from './android.ts'
import type { ExportFormat } from './chat.ts'
import { iosFormat } from './ios.ts'

const LINES_TO_CHECK = 50

/**
 * Works out which phone wrote the export from its first lines. The most common
 * header wins, so a message pasted from the other phone cannot change the answer.
 * Returns null when no line looks like a message.
 */
export function detectFormat(input: string): ExportFormat | null {
  let ios = 0
  let android = 0
  let checked = 0
  for (const [line] of input.matchAll(/[^\r\n]+/g)) {
    if (iosFormat.header.test(line)) ios++
    else if (androidFormat.header.test(line)) android++
    // Keep going past unreadable lines until one side is ahead.
    if (++checked >= LINES_TO_CHECK && ios !== android) break
  }
  if (ios === 0 && android === 0) return null
  return android > ios ? androidFormat : iosFormat
}
