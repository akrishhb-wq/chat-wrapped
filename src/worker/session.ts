import { parseExport } from '../parser/parse-export.ts'
import type { ParsedChat } from '../parser/types.ts'
import { ExportFileError } from '../parser/zip.ts'
import { createSearch, type SearchQuery, type SearchResults } from '../search/search.ts'
import { computeWrapped } from '../stats/compute-wrapped.ts'
import type { Period, WrappedStats } from '../stats/types.ts'

export type WorkerRequest =
  | { type: 'open'; file: Blob }
  | { type: 'period'; period?: Period }
  | { type: 'search'; id: number; query: SearchQuery }

export type WorkerResponse =
  | { type: 'progress'; step: 'reading' | 'counting'; done: number }
  | { type: 'ready'; stats: WrappedStats; participants: string[]; warnings: string[] }
  | { type: 'results'; id: number; results: SearchResults }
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
  let search: ReturnType<typeof createSearch> | null = null

  function sendStats() {
    if (!chat) return
    const { participants, warnings } = chat
    respond({ type: 'ready', stats: computeWrapped(chat, period), participants, warnings })
  }

  return async function handle(request: WorkerRequest): Promise<void> {
    try {
      if (request.type === 'search') {
        if (!chat) return
        search ??= createSearch(chat.messages)
        respond({ type: 'results', id: request.id, results: search(request.query) })
        return
      }
      // A period that arrives while the file is still being read is used once it is ready.
      if (request.type === 'period') period = request.period
      else {
        chat = null
        search = null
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
