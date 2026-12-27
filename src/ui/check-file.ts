/**
 * Says what is wrong with a file before reading it, or returns null. Names are
 * not checked, because phones sometimes rename exports. Anything else that is
 * not a chat is caught when it is read.
 */
export function checkFile(file: Pick<File, 'size' | 'type'>): string | null {
  if (file.size === 0) return 'This file is empty.'
  if (/^(?:image|video|audio)\/|^application\/pdf$/.test(file.type)) {
    return 'This is not a chat export. Choose the .txt or .zip file from WhatsApp.'
  }
  return null
}
