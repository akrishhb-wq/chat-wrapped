async function toDataUrl(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) throw new Error('A font could not be loaded.')
  const bytes = new Uint8Array(await response.arrayBuffer())
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return `data:font/woff2;base64,${btoa(binary)}`
}

/** The page's own @font-face rules, with each font file written into the CSS. */
async function readFontCss(): Promise<string> {
  const rules = [...document.styleSheets].flatMap((sheet) =>
    [...sheet.cssRules]
      .filter((rule) => rule instanceof CSSFontFaceRule)
      .map((rule) => ({ css: rule.cssText, base: sheet.href ?? location.href })),
  )
  const embedded = await Promise.all(
    rules.map(async ({ css, base }) => {
      const url = /url\(["']?([^"')]+)["']?\)/.exec(css)?.[1]
      if (url === undefined) return css
      const data = await toDataUrl(new URL(url, base).href)
      return css.replace(url, () => data)
    }),
  )
  return embedded.join('\n')
}

let fontCss: Promise<string> | undefined

/**
 * An image cannot use the page's fonts, so they have to be written into it.
 * Called when the page opens, so saving a card makes no request unless that failed.
 */
export function loadFontCss(): Promise<string> {
  if (!fontCss) {
    fontCss = readFontCss()
    // Whoever needs the fonts still sees the failure, and the next call tries again.
    fontCss.catch(() => (fontCss = undefined))
  }
  return fontCss
}
