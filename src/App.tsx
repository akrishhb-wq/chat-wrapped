import { useCallback, useEffect, useState } from 'react'
import type { Period } from './stats/types.ts'
import { checkFile } from './ui/check-file.ts'
import { Landing } from './ui/landing.tsx'
import { StoryViewer } from './ui/story-viewer.tsx'
import { useWrapped } from './worker/use-wrapped.ts'

export default function App() {
  const [file, setFile] = useState<File | null>(null)
  const [period, setPeriod] = useState<Period>()
  const [problem, setProblem] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const { state: wrapped, search } = useWrapped(file, period)

  const open = useCallback((next: File | null) => {
    const found = next && checkFile(next)
    setProblem(found)
    setPeriod(undefined)
    setFile(found === null ? next : null)
  }, [])
  const close = useCallback(() => open(null), [open])

  // The whole page takes a dropped file. Otherwise a near miss makes the browser leave the page.
  useEffect(() => {
    const onDragOver = (event: DragEvent) => {
      event.preventDefault()
      setDragging(true)
    }
    const onDragLeave = (event: DragEvent) => {
      if (event.relatedTarget === null) setDragging(false)
    }
    const onDrop = (event: DragEvent) => {
      event.preventDefault()
      setDragging(false)
      const dropped = event.dataTransfer?.files[0]
      if (dropped) open(dropped)
    }
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [open])

  async function openExample() {
    try {
      const { default: text } = await import('./fixtures/sample-ios.txt?raw')
      open(new File([text], 'example.txt'))
    } catch {
      setProblem('We could not load the example. Check your internet and reload the page.')
    }
  }

  if (wrapped.status === 'ready') {
    return (
      <StoryViewer
        stats={wrapped.stats}
        participants={wrapped.participants}
        warnings={wrapped.warnings}
        search={search}
        onPeriod={setPeriod}
        onClose={close}
      />
    )
  }
  return (
    <Landing
      state={wrapped}
      problem={problem}
      dragging={dragging}
      onFile={open}
      onExample={() => void openExample()}
    />
  )
}
