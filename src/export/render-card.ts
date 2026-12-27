import { toSvg } from 'html-to-image'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import type { Card } from '../cards/pick-cards.tsx'
import { loadFontCss } from './fonts.ts'

export const IMAGE_WIDTH = 1080
export const IMAGE_HEIGHT = 1920

async function draw(svg: string): Promise<Blob> {
  const image = new Image()
  image.src = svg
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = IMAGE_WIDTH
  canvas.height = IMAGE_HEIGHT
  canvas.getContext('2d')?.drawImage(image, 0, 0)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  // Safari has a limit on canvas memory, so give it back straight away.
  canvas.width = 0
  canvas.height = 0
  if (!blob) throw new Error('The browser could not make the image.')
  return blob
}

/** Draws the card at full size, out of sight, so the image is the same on every screen. */
async function renderCard({ id, element }: Card): Promise<File> {
  const fontEmbedCSS = await loadFontCss()
  const host = document.createElement('div')
  host.inert = true
  host.style.cssText = `position: fixed; top: 0; left: -${IMAGE_WIDTH * 2}px; width: ${IMAGE_WIDTH}px`
  document.body.append(host)
  const root = createRoot(host)
  try {
    flushSync(() => root.render(element))
    const card = host.firstElementChild
    if (!(card instanceof HTMLElement)) throw new Error('The card is empty.')
    await document.fonts.ready
    const svg = await toSvg(card, { fontEmbedCSS, width: IMAGE_WIDTH, height: IMAGE_HEIGHT })
    return new File([await draw(svg)], `chat-wrapped-${id}.png`, { type: 'image/png' })
  } finally {
    root.unmount()
    host.remove()
  }
}

const images = new WeakMap<Card, Promise<File>>()

/** The card as a 1080 x 1920 PNG. The same card is only drawn once. */
export function cardImage(card: Card): Promise<File> {
  let image = images.get(card)
  if (!image) {
    image = renderCard(card)
    images.set(card, image)
    // Let a failed card be tried again.
    image.catch(() => images.delete(card))
  }
  return image
}
