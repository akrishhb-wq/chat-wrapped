import { useEffect, useRef, useState } from 'react'
import type { Period, WrappedStats } from '../stats/types.ts'
import { UNKNOWN_ERROR, type WorkerRequest, type WorkerResponse } from './session.ts'

export type WrappedState =
  | { status: 'idle' }
  | { status: 'working'; step: 'reading' | 'counting'; done: number }
  | { status: 'ready'; stats: WrappedStats; warnings: string[] }
  | { status: 'error'; message: string }

const IDLE: WrappedState = { status: 'idle' }
const STARTING: WrappedState = { status: 'working', step: 'reading', done: 0 }

function toState(response: WorkerResponse): WrappedState {
  switch (response.type) {
    case 'progress':
      return { status: 'working', step: response.step, done: response.done }
    case 'ready':
      return { status: 'ready', stats: response.stats, warnings: response.warnings }
    case 'error':
      return { status: 'error', message: response.message }
  }
}

/**
 * Reads a chat in a Web Worker and returns its stats. Pass null to clear the
 * chat. Leave `period` out to let the stats pick the year.
 */
export function useWrapped(file: File | null, period?: Period): WrappedState {
  // Remembering which file a state belongs to hides an old chat as soon as the file changes.
  const [result, setResult] = useState<{ file: File; state: WrappedState } | null>(null)
  const workerRef = useRef<Worker | null>(null)
  const sentPeriod = useRef<Period | undefined>(undefined)

  useEffect(() => {
    if (!file) return
    const worker = new Worker(new URL('./wrapped.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      setResult({ file, state: toState(event.data) })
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
      setResult(null)
    }
  }, [file])

  // Runs after the effect above, so a new file is always opened before its period is set.
  useEffect(() => {
    if (!workerRef.current || sentPeriod.current === period) return
    sentPeriod.current = period
    workerRef.current.postMessage({ type: 'period', period } satisfies WorkerRequest)
  }, [file, period])

  if (!file) return IDLE
  return result?.file === file ? result.state : STARTING
}
