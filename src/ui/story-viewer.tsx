import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { hideNames } from '../cards/hide-names.ts'
import { pickCards } from '../cards/pick-cards.tsx'
import type { Period, WrappedStats } from '../stats/types.ts'
import type { Search } from '../worker/use-wrapped.ts'
import { ExportButtons } from './export-buttons.tsx'
import { SearchDialog } from './search-dialog.tsx'

const SWIPE_DISTANCE = 40

interface StoryViewerProps {
  stats: WrappedStats
  /** Everyone in the chat, whatever the year. */
  participants: string[]
  /** Anything the person should know about how their file was read. */
  warnings: string[]
  search: Search
  onPeriod: (period: Period) => void
  onClose: () => void
}

/** Shows one card at a time. Tap the sides, swipe, or use the arrow keys to move. */
export function StoryViewer({
  stats,
  participants,
  warnings,
  search,
  onPeriod,
  onClose,
}: StoryViewerProps) {
  const [index, setIndex] = useState(0)
  const [namesHidden, setNamesHidden] = useState(false)
  const [searching, setSearching] = useState(false)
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
    // The search has its own keys.
    if (searching) return
    const onKeyDown = (event: KeyboardEvent) => {
      // The year menu uses the same keys.
      if (event.target instanceof HTMLSelectElement) return
      if (event.key === 'ArrowRight') setIndex(Math.min(current + 1, last))
      else if (event.key === 'ArrowLeft') setIndex(Math.max(current - 1, 0))
      else if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [current, last, onClose, searching])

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
    <main className="flex h-svh min-h-min flex-col items-center bg-ink text-paper">
      <h1 className="sr-only">Your cards</h1>
      <div className="flex min-h-80 w-full flex-1 flex-col items-center justify-center [container-type:size]">
        {/* As big as a 9:16 card can be here, with room for the progress bars above it. */}
        <div className="w-[min(100cqw,(100cqh_-_1.5rem)*9/16)]">
          <div aria-hidden className="flex h-6 items-center gap-1 px-3">
            {cards.map(({ id }, position) => (
              <div
                key={id}
                className={`h-1 flex-1 ${position <= current ? 'bg-paper' : 'bg-paper/35'}`}
              />
            ))}
          </div>
          <div
            className="relative touch-pan-y select-none"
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
            {/* Not disabled at the ends, because that would lose the keyboard's place. */}
            <button
              type="button"
              aria-label="Previous card"
              aria-disabled={current === 0}
              className="absolute inset-y-0 left-0 w-1/3 -outline-offset-4"
              onClick={() => tap(-1)}
            />
            <button
              type="button"
              aria-label="Next card"
              aria-disabled={current === last}
              className="absolute inset-y-0 right-0 w-2/3 -outline-offset-4"
              onClick={() => tap(1)}
            />
          </div>
        </div>
      </div>
      <div className="flex w-full max-w-sm flex-col gap-1 px-4 pt-2 pb-1">
        <ExportButtons cards={cards} card={card} />
        {/* Keeps its space when hidden, so the card does not change size. */}
        <p className={`text-sm ${namesHidden ? 'invisible' : ''}`}>
          Ask your group before you post their names.
        </p>
        {warnings.map((warning) => (
          <p key={warning} className="text-sm">
            {warning}
          </p>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-x-3 max-[22rem]:text-sm">
          {stats.years.length > 1 && (
            <select
              aria-label="Year"
              className="min-h-11 bg-ink text-base"
              value={stats.period}
              onChange={({ target }) =>
                onPeriod(target.value === 'all' ? 'all' : Number(target.value))
              }
            >
              {stats.years.map((year) => (
                <option key={year}>{year}</option>
              ))}
              <option value="all">All time</option>
            </select>
          )}
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              className="size-5"
              checked={namesHidden}
              onChange={(event) => setNamesHidden(event.target.checked)}
            />
            Hide names
          </label>
          <button type="button" className="min-h-11 underline" onClick={() => setSearching(true)}>
            Search
          </button>
          <button type="button" className="min-h-11 underline" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
      {searching && (
        <SearchDialog
          participants={participants}
          search={search}
          onClose={() => setSearching(false)}
        />
      )}
    </main>
  )
}
