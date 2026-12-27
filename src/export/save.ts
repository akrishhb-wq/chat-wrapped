import JSZip from 'jszip'

/** Hands a file to the browser's downloads. */
export function download(file: File) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  // Safari starts the download a moment after the click.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}

/** Puts the images in one zip, numbered so they stay in story order. */
export async function zipImages(images: readonly File[]): Promise<File> {
  const zip = new JSZip()
  for (const [index, image] of images.entries()) {
    zip.file(`${index + 1}-${image.name}`, await image.arrayBuffer())
  }
  // PNGs are already compressed.
  const bytes = await zip.generateAsync({ type: 'arraybuffer', compression: 'STORE' })
  return new File([bytes], 'chat-wrapped.zip', { type: 'application/zip' })
}

/** Whether this browser has a share sheet that takes images. */
export function canShareImages(): boolean {
  const file = new File([], 'card.png', { type: 'image/png' })
  return navigator.canShare?.({ files: [file] }) ?? false
}

export type ShareResult = 'done' | 'tap-again'

/**
 * Opens the share sheet. Browsers only allow that shortly after a tap, so if
 * drawing the card took too long the person has to tap once more.
 */
export async function shareImage(image: File): Promise<ShareResult> {
  try {
    await navigator.share({ files: [image] })
  } catch (error) {
    const name = error instanceof Error ? error.name : ''
    if (name === 'NotAllowedError') return 'tap-again'
    // Closing the share sheet is not a problem.
    if (name !== 'AbortError') throw error
  }
  return 'done'
}
