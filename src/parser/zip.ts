// Imported up front, not on demand, so opening a zip never makes a network request.
import JSZip from 'jszip'

/** A file that cannot be opened. The message is safe to show and never has chat content in it. */
export class ExportFileError extends Error {
  override name = 'ExportFileError'
}

/** Zip files start with "PK" and 3, 4. An empty zip has 5, 6 instead. */
export function isZip(bytes: Uint8Array): boolean {
  return (
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 3 && bytes[3] === 4) || (bytes[2] === 5 && bytes[3] === 6))
  )
}

/** Lower is better. Someone may have shared a .txt file in the chat, so the usual names go first. */
function rank(path: string): number {
  const name = path.slice(path.lastIndexOf('/') + 1)
  if (name === '_chat.txt') return 0
  return /^WhatsApp Chat\b/i.test(name) ? 1 : 2
}

/** Finds the chat inside a zipped export and returns its bytes. Media files are never unpacked. */
export async function readChatFromZip(bytes: Uint8Array): Promise<Uint8Array> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(bytes)
  } catch {
    throw new ExportFileError('We could not open this zip file.')
  }

  const [chat] = zip
    // Macs add hidden "__MACOSX/._name.txt" copies when they zip a file.
    .filter((path, file) => !file.dir && /\.txt$/i.test(path) && !/(?:^|\/)\._/.test(path))
    .toSorted((a, b) => rank(a.name) - rank(b.name))
  if (!chat) throw new ExportFileError('There is no chat in this zip file.')

  try {
    return await chat.async('uint8array')
  } catch {
    throw new ExportFileError('We could not open this zip file.')
  }
}
