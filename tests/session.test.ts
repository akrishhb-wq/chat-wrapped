import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { createSession, UNKNOWN_ERROR, type WorkerResponse } from '../src/worker/session.ts'

const sample = readFileSync(new URL('../src/fixtures/sample-ios.txt', import.meta.url), 'utf8')

function openSession() {
  const responses: WorkerResponse[] = []
  const handle = createSession((response) => responses.push(response))
  return { responses, handle }
}

describe('worker session', () => {
  it('reports progress, then sends the stats', async () => {
    const { responses, handle } = openSession()
    await handle({ type: 'open', file: new Blob([sample.repeat(10)]) })
    const reading = responses.flatMap((response) =>
      response.type === 'progress' && response.step === 'reading' ? response.done : [],
    )
    expect(reading.length).toBeGreaterThan(3)
    expect(reading).toEqual(reading.toSorted((a, b) => a - b))
    expect(reading.at(-1)).toBe(1)
    expect(responses.at(-2)).toEqual({ type: 'progress', step: 'counting', done: 1 })
    expect(responses.at(-1)).toMatchObject({ type: 'ready', stats: { period: 2026 }, warnings: [] })
  })

  it('changes the period without opening the file again', async () => {
    const { responses, handle } = openSession()
    await handle({ type: 'open', file: new Blob([sample]) })
    responses.length = 0
    await handle({ type: 'period', period: 2025 })
    expect(responses).toMatchObject([{ type: 'ready', stats: { period: 2025 } }])
  })

  it('uses a period that arrives while the file is being read', async () => {
    const { responses, handle } = openSession()
    const opening = handle({ type: 'open', file: new Blob([sample]) })
    await handle({ type: 'period', period: 'all' })
    await opening
    expect(responses.filter((response) => response.type === 'ready')).toMatchObject([
      { stats: { period: 'all' } },
    ])
  })

  it('searches the open chat, whatever the period', async () => {
    const { responses, handle } = openSession()
    await handle({ type: 'search', id: 1, query: { text: 'sunscreen', limit: 1 } })
    expect(responses).toEqual([])
    await handle({ type: 'open', file: new Blob([sample]) })
    await handle({ type: 'period', period: 2025 })
    responses.length = 0
    await handle({ type: 'search', id: 2, query: { text: 'sunscreen', limit: 1 } })
    expect(responses).toMatchObject([
      {
        type: 'results',
        id: 2,
        results: { hits: [{ message: { text: 'did anyone bring sunscreen last time' } }] },
      },
    ])
  })

  it('forgets the last chat when another is opened', async () => {
    const { responses, handle } = openSession()
    await handle({ type: 'open', file: new Blob([sample]) })
    await handle({ type: 'search', id: 1, query: { text: 'sunscreen', limit: 1 } })
    await handle({ type: 'open', file: new Blob(['[1/3/2026, 9:00:00 AM] Ana: hello']) })
    await handle({ type: 'search', id: 2, query: { text: 'sunscreen', limit: 1 } })
    expect(responses.at(-1)).toMatchObject({ id: 2, results: { total: 0 } })
  })

  it('explains when there is no chat in the file', async () => {
    const { responses, handle } = openSession()
    await handle({ type: 'open', file: new Blob(['a shopping list']) })
    expect(responses.at(-1)).toEqual({
      type: 'error',
      message: 'We could not find a WhatsApp chat in this file.',
    })
  })

  it('passes on what is wrong with a zip', async () => {
    const { responses, handle } = openSession()
    await handle({ type: 'open', file: new Blob(['PK\u0003\u0004 broken']) })
    expect(responses.at(-1)).toEqual({ type: 'error', message: 'We could not open this zip file.' })
  })

  it('never repeats an unexpected error, because it could quote the chat', async () => {
    const { responses, handle } = openSession()
    const file = new Blob([sample])
    vi.spyOn(file, 'arrayBuffer').mockRejectedValue(new Error('private text'))
    await handle({ type: 'open', file })
    expect(responses).toEqual([{ type: 'error', message: UNKNOWN_ERROR }])
  })
})
