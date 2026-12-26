const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' })
const splitGraphemes = (text: string) => [...graphemes.segment(text)].map(({ segment }) => segment)

const MAX_CHARACTERS = 28

/**
 * How wide a character is compared with its font size, rounded up from
 * measurements of the bold, wide style used for big text.
 */
function widthOf(character: string): number {
  // Emojis and scripts such as Chinese, which come from the phone's own fonts.
  if (character >= '\u0250') return 1.25
  if (/[fijlrtI.,'-]/.test(character)) return 0.5
  if (/[mwMW]/.test(character)) return 1.22
  return /[a-z\d]/.test(character) ? 0.8 : 1.02
}

/** Cuts very long names without splitting an emoji in half. */
export function shorten(text: string, max = MAX_CHARACTERS): string {
  const characters = splitGraphemes(text)
  return characters.length <= max
    ? text
    : `${characters
        .slice(0, max - 1)
        .join('')
        .trimEnd()}…`
}

const MAX_LINES = 3
/** Below this, text is too small for a headline, so a very long word is split instead. */
const MIN_SIZE = 72
const SPACE_WIDTH = 0.3

/**
 * The largest font size, up to `max`, that keeps every word whole and the text
 * within three lines of `width`.
 */
export function fitFontSize(text: string, width: number, max: number): number {
  const words = text
    .split(/\s+/)
    .map((word) => splitGraphemes(word).reduce((sum, character) => sum + widthOf(character), 0))

  function fits(size: number): boolean {
    const room = width / size
    let lines = 1
    let used = 0
    for (const word of words) {
      if (word > room) return false
      if (used > 0 && used + SPACE_WIDTH + word > room) {
        lines++
        used = word
      } else used += (used > 0 ? SPACE_WIDTH : 0) + word
    }
    return lines <= MAX_LINES
  }

  let size = max
  while (size > MIN_SIZE && !fits(size)) size--
  return size
}
