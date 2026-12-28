import { useCallback, useEffect, useRef, useState } from 'react'
import type { SearchQuery, SearchResults } from '../search/search.ts'
import type { Period, WrappedStats } from '../stats/types.ts'
import WrappedWorker from './wrapped.worker.ts?worker&inline'
import { UNKNOWN_ERROR, type WorkerRequest, type WorkerResponse } from './session.ts'

export type WrappedState =
  | { status: 'idle' }
  | { status: 'working'; step: 'reading' | 'counting'; done: number }
  | { status: 'ready'; stats: WrappedStats; participants: string[]; warnings: string[] }
  | { status: 'error'; message: string }

/** Resolves with null if a newer search replaces this one. */
export type Search = (query: SearchQuery) => Promise<SearchResults | null>

const IDLE: WrappedState = { status: 'idle' }
const STARTING: WrappedState = { status: 'working', step: 'reading', done: 0 }

function toState(response: Exclude<WorkerResponse, { type: 'results' }>): WrappedState {
  switch (response.type) {
    case 'progress':
      return { status: 'working', step: response.step, done: response.done }
    case 'ready':
      return {
        status: 'ready',
        stats: response.stats,
        participants: response.participants,
        warnings: response.warnings,
      }
    case 'error':
      return { status: 'error', message: response.message }
  }
}

/**
 * Reads a chat in a Web Worker and returns its stats. Pass null to clear the
 * chat. Leave `period` out to let the stats pick the year.
 */
export function useWrapped(
  file: File | null,
  period?: Period,
): { state: WrappedState; search: Search } {
  // Remembering which file a state belongs to hides an old chat as soon as the file changes.
  const [result, setResult] = useState<{ file: File; state: WrappedState } | null>(null)
  const workerRef = useRef<Worker | null>(null)
  const sentPeriod = useRef<Period | undefined>(undefined)
  const pending = useRef<{ id: number; resolve: (results: SearchResults | null) => void }>(null)
  const lastSearch = useRef(0)

  useEffect(() => {
    if (!file) return
    // The worker is part of the page's own script, so starting it never makes a request. It also
    // has to follow the page's content policy.
    const worker = new WrappedWorker()
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const response = event.data
      if (response.type !== 'results') setResult({ file, state: toState(response) })
      else if (response.id === pending.current?.id) {
        pending.current.resolve(response.results)
        pending.current = null
      }
    }
    worker.onerror = () => {
      setResult({ file, state: { status: 'error', message: UNKNOWN_ERROR } })
    }
    workerRef.current = worker
    sentPeriod.current = undefined
    worker.postMessage({ type: 'open', file } satisfies WorkerRequest)
    return () => {
      worker.terminate()
      workerRef.current = null
      pending.current?.resolve(null)
      pending.current = null
      setResult(null)
    }
  }, [file])

  // Runs after the effect above, so a new file is always opened before its period is set.
  useEffect(() => {
    if (!workerRef.current || sentPeriod.current === period) return
    sentPeriod.current = period
    workerRef.current.postMessage({ type: 'period', period } satisfies WorkerRequest)
  }, [file, period])

  const search = useCallback<Search>(
    (query) =>
      new Promise((resolve) => {
        pending.current?.resolve(null)
        pending.current = null
        if (!workerRef.current) return resolve(null)
        const id = ++lastSearch.current
        pending.current = { id, resolve }
        workerRef.current.postMessage({ type: 'search', id, query } satisfies WorkerRequest)
      }),
    [],
  )

  if (!file) return { state: IDLE, search }
  return { state: result?.file === file ? result.state : STARTING, search }
}
