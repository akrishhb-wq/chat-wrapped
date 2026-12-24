import { parseExport } from '../parser/parse-export.ts'
import type { ParsedChat } from '../parser/types.ts'
import { ExportFileError } from '../parser/zip.ts'
import { computeWrapped } from '../stats/compute-wrapped.ts'
import type { Period, WrappedStats } from '../stats/types.ts'

export type WorkerRequest = { type: 'open'; file: Blob } | { type: 'period'; period?: Period }

export type WorkerResponse =
  | { type: 'progress'; step: 'reading' | 'counting'; done: number }
  | { type: 'ready'; stats: WrappedStats; warnings: string[] }
  | { type: 'error'; message: string }

export const UNKNOWN_ERROR = 'Something went wrong while reading this file.'
const NO_CHAT = 'We could not find a WhatsApp chat in this file.'

/**
 * Handles requests for one opened chat. The chat stays here, inside the worker,
 * so changing the year does not read the file again and closing the worker
 * clears it from memory.
 */
export function createSession(respond: (response: WorkerResponse) => void) {
  let chat: ParsedChat | null = null
  let period: Period | undefined

  function sendStats() {
    if (!chat) return
    respond({ type: 'ready', stats: computeWrapped(chat, period), warnings: chat.warnings })
  }

  return async function handle(request: WorkerRequest): Promise<void> {
    try {
      // A period that arrives while the file is still being read is used once it is ready.
      if (request.type === 'period') period = request.period
      else {
        chat = null
        const parsed = await parseExport(await request.file.arrayBuffer(), {
          onProgress: (done) => respond({ type: 'progress', step: 'reading', done }),
        })
        if (!parsed.messages.some((message) => message.author !== null)) {
          respond({ type: 'error', message: NO_CHAT })
          return
        }
        chat = parsed
        respond({ type: 'progress', step: 'counting', done: 1 })
      }
      sendStats()
    } catch (error) {
      // Other errors could quote the chat, so only our own messages are passed on.
      const message = error instanceof ExportFileError ? error.message : UNKNOWN_ERROR
      respond({ type: 'error', message })
    }
  }
}
