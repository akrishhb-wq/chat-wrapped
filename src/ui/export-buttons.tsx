import { useState } from 'react'
import type { Card } from '../cards/pick-cards.tsx'
import { cardImage } from '../export/render-card.ts'
import { canShareImages, download, shareImage, zipImages } from '../export/save.ts'

type Action = 'share' | 'save' | 'save-all'

const canShare = canShareImages()

interface ExportButtonsProps {
  cards: Card[]
  card: Card
}

export function ExportButtons({ cards, card }: ExportButtonsProps) {
  const [busy, setBusy] = useState<Action | null>(null)
  // Remembers its card, because "Tap Share again" is wrong once another card is showing.
  const [message, setMessage] = useState<{ card: Card; text: string } | null>(null)

  async function run(action: Action) {
    if (busy !== null) return
    setBusy(action)
    setMessage(null)
    try {
      if (action === 'share') {
        const result = await shareImage(await cardImage(card))
        if (result === 'tap-again') {
          setMessage({ card, text: 'Your card is ready. Tap Share again.' })
        }
      } else if (action === 'save') {
        download(await cardImage(card))
      } else {
        const images: File[] = []
        // One at a time, because phones have little memory for images.
        for (const each of cards) images.push(await cardImage(each))
        download(await zipImages(images))
      }
    } catch {
      setMessage({ card, text: 'We could not make the image. Please try again.' })
    } finally {
      setBusy(null)
    }
  }

  const actions: [Action, string][] = [
    ['save', 'Save card'],
    ['save-all', 'Save all'],
  ]
  if (canShare) actions.unshift(['share', 'Share'])

  return (
    <>
      <div className="flex gap-2">
        {actions.map(([action, label], position) => (
          <button
            key={action}
            type="button"
            // Unlike disabled, this keeps the keyboard's place.
            aria-disabled={busy !== null}
            className={`min-h-11 flex-1 border-2 border-paper font-semibold aria-disabled:opacity-60 ${
              position === 0 ? 'bg-paper text-ink' : ''
            }`}
            onClick={() => void run(action)}
          >
            {busy === action ? 'Working…' : label}
          </button>
        ))}
      </div>
      <p role="status" className="text-sm empty:hidden">
        {message?.card === card && message.text}
      </p>
    </>
  )
}
