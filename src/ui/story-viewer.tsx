import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { hideNames } from '../cards/hide-names.ts'
import { pickCards } from '../cards/pick-cards.tsx'
import type { WrappedStats } from '../stats/types.ts'

const SWIPE_DISTANCE = 40
/** As big as fits a 9:16 card, with room for the progress bars and the controls. */
const WIDTH = 'w-[min(100vw,calc((100svh-5.5rem)*9/16))]'

interface StoryViewerProps {
  stats: WrappedStats
  onClose: () => void
}

/** Shows one card at a time. Tap the sides, swipe, or use the arrow keys to move. */
export function StoryViewer({ stats, onClose }: StoryViewerProps) {
  const [index, setIndex] = useState(0)
  const [namesHidden, setNamesHidden] = useState(false)
  const cards = useMemo(
    () => pickCards(namesHidden ? hideNames(stats) : stats),
    [stats, namesHidden],
  )
  const last = cards.length - 1
  // Another year can have fewer cards.
  const current = Math.max(0, Math.min(index, last))
  const swipeStart = useRef<number | null>(null)
  const swiped = useRef(false)

  const move = (step: 1 | -1) => setIndex(Math.max(0, Math.min(current + step, last)))

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') setIndex(Math.min(current + 1, last))
      else if (event.key === 'ArrowLeft') setIndex(Math.max(current - 1, 0))
      else if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [current, last, onClose])

  function onPointerDown(event: PointerEvent) {
    swipeStart.current = event.clientX
    swiped.current = false
  }

  function onPointerUp(event: PointerEvent) {
    if (swipeStart.current === null) return
    const distance = event.clientX - swipeStart.current
    swipeStart.current = null
    if (Math.abs(distance) < SWIPE_DISTANCE) return
    swiped.current = true
    move(distance < 0 ? 1 : -1)
  }

  // A swipe also ends in a click on the button underneath, which must not move twice.
  function tap(step: 1 | -1) {
    if (!swiped.current) move(step)
    swiped.current = false
  }

  const card = cards[current]
  if (!card) return null

  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-ink text-paper">
      <div aria-hidden className={`flex h-6 items-center gap-1 px-3 ${WIDTH}`}>
        {cards.map(({ id }, position) => (
          <div
            key={id}
            className={`h-1 flex-1 ${position <= current ? 'bg-paper' : 'bg-paper/35'}`}
          />
        ))}
      </div>
      <div
        className={`relative ${WIDTH} touch-pan-y select-none`}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipeStart.current = null)}
      >
        <div aria-live="polite">
          <p className="sr-only">
            Card {current + 1} of {cards.length}
          </p>
          {card.element}
        </div>
        <button
          type="button"
          aria-label="Previous card"
          disabled={current === 0}
          className="absolute inset-y-0 left-0 w-1/3 -outline-offset-4"
          onClick={() => tap(-1)}
        />
        <button
          type="button"
          aria-label="Next card"
          disabled={current === last}
          className="absolute inset-y-0 right-0 w-2/3 -outline-offset-4"
          onClick={() => tap(1)}
        />
      </div>
      <div className="flex h-16 w-full max-w-sm items-center justify-between px-4">
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            className="size-5"
            checked={namesHidden}
            onChange={(event) => setNamesHidden(event.target.checked)}
          />
          Hide names
        </label>
        <button type="button" className="min-h-11 px-2 underline" onClick={onClose}>
          Close
        </button>
      </div>
    </main>
  )
}
