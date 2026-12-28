import type { WrappedState } from '../worker/use-wrapped.ts'

interface LandingProps {
  state: WrappedState
  /** A problem found before the file was read. */
  problem: string | null
  dragging: boolean
  onFile: (file: File) => void
  onExample: () => void
}

export function Landing({ state, problem, dragging, onFile, onExample }: LandingProps) {
  const error = problem ?? (state.status === 'error' ? state.message : null)
  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col justify-center gap-6 px-6 py-12">
      <h1 className="text-5xl font-bold tracking-tight">Chat Wrapped</h1>
      <p className="text-xl">
        Story cards for your WhatsApp group chat. Your chat never leaves your device.
      </p>
      {state.status === 'working' ? (
        <label className="flex min-h-44 flex-col justify-center gap-3 font-semibold">
          {state.step === 'reading' ? 'Reading your chat' : 'Making your cards'}
          <progress className="h-3 w-full accent-ink" value={state.done} />
        </label>
      ) : (
        <div className="flex flex-col items-start gap-2">
          <label
            className={`flex min-h-44 w-full cursor-pointer flex-col items-center justify-center gap-2 border-2 border-ink p-6 text-center has-focus-visible:outline-3 has-focus-visible:outline-offset-3 ${
              dragging ? 'bg-ink text-paper' : ''
            }`}
          >
            <span className="text-xl font-semibold">Choose your chat export</span>
            <span>A .zip or .txt file</span>
            <input
              type="file"
              accept=".zip,.txt,application/zip,text/plain"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0]
                // Lets the same file be chosen again after an error.
                event.target.value = ''
                if (file) onFile(file)
              }}
            />
          </label>
          {error !== null && (
            <p role="alert" className="font-semibold">
              {error}
            </p>
          )}
          <button type="button" className="min-h-11 underline" onClick={onExample}>
            See an example
          </button>
        </div>
      )}
      <details>
        <summary className="min-h-11 cursor-pointer content-center font-semibold">
          How do I export my chat?
        </summary>
        <dl className="mt-2 grid gap-3">
          <div>
            <dt className="font-semibold">iPhone</dt>
            <dd>Open the chat, tap its name, then Export Chat.</dd>
          </div>
          <div>
            <dt className="font-semibold">Android</dt>
            <dd>Open the chat, tap the three dots, then More and Export chat.</dd>
          </div>
        </dl>
        <p className="mt-3">Choose without media.</p>
      </details>
      <a href="/privacy.html" className="self-start underline">
        Privacy
      </a>
    </main>
  )
}
