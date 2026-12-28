/**
 * Makes public/preview.png, the picture shown when someone shares a link to the
 * site. It opens the built page with the fake sample chat and uses its cards.
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import JSZip from 'jszip'
import { preview } from 'vite'

const path = (name: string) => fileURLToPath(new URL(`../${name}`, import.meta.url))
const CARDS = ['numbers', 'yapper', 'peak-day']

const server = await preview({ preview: { port: 4184, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const site = await browser.newPage()
  await site.goto('http://localhost:4184/')
  await site
    .getByLabel('Choose your chat export')
    .setInputFiles(path('src/fixtures/sample-ios.txt'))
  const downloading = site.waitForEvent('download')
  await site.getByRole('button', { name: 'Save all' }).click()
  const zip = await JSZip.loadAsync(await readFile(await (await downloading).path()))

  const images = await Promise.all(
    CARDS.map(async (id) => {
      const [file] = zip.file(new RegExp(`-${id}\\.png$`))
      if (!file) throw new Error(`There is no ${id} card.`)
      return `<img src="data:image/png;base64,${await file.async('base64')}">`
    }),
  )
  const font = await readFile(
    path('node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2'),
    'base64',
  )
  const picture = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await picture.setContent(`
    <style>
      @font-face {
        font-family: Archivo;
        font-weight: 100 900;
        src: url(data:font/woff2;base64,${font});
      }
      body { margin: 0; height: 630px; display: flex; align-items: center; gap: 24px;
        padding: 0 48px; box-sizing: border-box; background: #17130f; color: #fff8ec;
        font-family: Archivo; }
      div { flex: 1; }
      h1 { margin: 0 0 16px; font-size: 68px; line-height: 1; }
      p { margin: 0; font-size: 28px; line-height: 1.3; }
      img { height: 440px; }
    </style>
    <div><h1>Chat Wrapped</h1><p>Story cards for your group chat</p></div>
    ${images.join('')}`)
  await picture.evaluate(() => document.fonts.ready)
  await picture.screenshot({ path: path('public/preview.png') })
} finally {
  await browser.close()
  await server.close()
}
