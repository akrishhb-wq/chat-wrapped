import type { MediaType } from './types.ts'

/** Works out what an attached file is from its name. */
export function attachmentType(fileName: string): MediaType {
  // iPhone file names say what they are, for example "00000012-STICKER-2026-12-21.webp".
  if (/-STICKER-|\.webp$/i.test(fileName)) return 'sticker'
  if (/-GIF-|\.gif$/i.test(fileName)) return 'gif'
  if (/\.(?:jpe?g|png|heic)$/i.test(fileName)) return 'image'
  if (/\.(?:mp4|mov|3gp)$/i.test(fileName)) return 'video'
  if (/\.(?:opus|m4a|mp3|aac|ogg)$/i.test(fileName)) return 'audio'
  if (/\.vcf$/i.test(fileName)) return 'other'
  return 'document'
}
