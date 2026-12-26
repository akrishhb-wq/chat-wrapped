import { useCallback, useState } from 'react'
import { StoryViewer } from './ui/story-viewer.tsx'
import { useWrapped } from './worker/use-wrapped.ts'

export default function App() {
  const [file, setFile] = useState<File | null>(null)
  const wrapped = useWrapped(file)
  const close = useCallback(() => setFile(null), [])

  async function openExample() {
    const { default: text } = await import('./fixtures/sample-ios.txt?raw')
    setFile(new File([text], 'example.txt'))
  }

  if (wrapped.status === 'ready') return <StoryViewer stats={wrapped.stats} onClose={close} />

  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col items-start justify-center gap-4 px-6 py-12">
      <h1 className="text-5xl font-bold tracking-tight">Chat Wrapped</h1>
      <p className="text-xl">Story cards for your WhatsApp group chat.</p>
      <p>
        Everything runs in your browser. Your chat is never uploaded. This is an early build, so for
        now it only opens a made-up chat.
      </p>
      <button
        type="button"
        className="mt-4 min-h-12 bg-ink px-6 font-semibold text-paper disabled:opacity-60"
        disabled={wrapped.status === 'working'}
        onClick={() => void openExample()}
      >
        See an example
      </button>
      {wrapped.status === 'error' && <p role="alert">{wrapped.message}</p>}
    </main>
  )
}
