import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'
import JSZip from 'jszip'

const sample = fileURLToPath(new URL('../src/fixtures/sample-ios.txt', import.meta.url))

const CARDS = [
  '2026 in numbers',
  'The yapper',
  'Fastest replier',
  'Ghost of the chat',
  'Peak day',
  'Night owl',
  'Said the most',
  'Your chat is',
]

async function openSample(page: Page) {
  await page.goto('/')
  await page.getByLabel('Choose your chat export').setInputFiles(sample)
  await expect(page.getByRole('heading', { name: CARDS[0] })).toBeVisible()
}

/** Decodes the image in the browser and measures how much of it is the background colour. */
function inspect(page: Page, png: Buffer) {
  return page.evaluate(async (base64) => {
    const image = new Image()
    image.src = `data:image/png;base64,${base64}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, image.width, image.height)
    let background = 0
    for (let at = 0; at < data.length; at += 4) {
      if (data[at] === data[0] && data[at + 1] === data[1] && data[at + 2] === data[2]) background++
    }
    return {
      width: image.width,
      height: image.height,
      corner: [...data.slice(0, 4)],
      background: background / (data.length / 4),
    }
  }, png.toString('base64'))
}

test('opens a chat, steps through every card and saves one', async ({ page }) => {
  await openSample(page)
  for (const title of CARDS.slice(1)) {
    await page.getByRole('button', { name: 'Next card' }).click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
  }
  await expect(page.getByRole('button', { name: 'Next card' })).toBeDisabled()

  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save card' }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe('chat-wrapped-personality.png')
  const image = await inspect(page, await readFile(await download.path()))
  expect(image).toMatchObject({ width: 1080, height: 1920, corner: [0x7a, 0x1f, 0x3d, 255] })
  // Mostly background, but with text on it.
  expect(image.background).toBeGreaterThan(0.5)
  expect(image.background).toBeLessThan(0.98)
})

test('saves every card in one zip, in story order', async ({ page }) => {
  await openSample(page)
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save all' }).click()
  const zip = await JSZip.loadAsync(await readFile(await (await downloading).path()))
  expect(Object.keys(zip.files)).toEqual([
    '1-chat-wrapped-numbers.png',
    '2-chat-wrapped-yapper.png',
    '3-chat-wrapped-fastest-replier.png',
    '4-chat-wrapped-ghost.png',
    '5-chat-wrapped-peak-day.png',
    '6-chat-wrapped-night-owl.png',
    '7-chat-wrapped-said-the-most.png',
    '8-chat-wrapped-personality.png',
  ])
})

test('opens a zipped Android export', async ({ page }) => {
  const android = new URL('../src/fixtures/sample-android.txt', import.meta.url)
  const zip = new JSZip()
  zip.file('WhatsApp Chat with Sunday Hikers.txt', await readFile(android))
  await page.goto('/')
  await page.getByLabel('Choose your chat export').setInputFiles({
    name: 'WhatsApp Chat with Sunday Hikers.zip',
    mimeType: 'application/zip',
    buffer: await zip.generateAsync({ type: 'nodebuffer' }),
  })
  await expect(page.getByRole('heading', { name: CARDS[0] })).toBeVisible()
  // This export does not say which media are photos.
  await expect(page.getByText('Photos and other media')).toBeVisible()
})

test('hides the names on every card', async ({ page }) => {
  await openSample(page)
  await page.getByLabel('Hide names').check()
  await expect(page.getByText('Ask your group before you post their names.')).toBeHidden()
  for (const card of CARDS) {
    await expect(page.getByRole('heading', { name: card })).toBeVisible()
    await expect(page.locator('main')).not.toContainText(/Maya|Jonah|Priya|Tomas|Leo/)
    await page.keyboard.press('ArrowRight')
  }
})

test('swipes one card at a time', async ({ page }) => {
  await openSample(page)
  const next = (await page.getByRole('button', { name: 'Next card' }).boundingBox())!
  const swipe = async (from: number, to: number) => {
    const y = next.y + next.height / 2
    await page.mouse.move(next.x + from, y)
    await page.mouse.down()
    await page.mouse.move(next.x + to, y)
    await page.mouse.up()
  }
  await swipe(150, 50)
  await expect(page.getByRole('heading', { name: CARDS[1] })).toBeVisible()
  await swipe(50, 150)
  await expect(page.getByRole('heading', { name: CARDS[0] })).toBeVisible()
})

test('shares the card, and asks for another tap if the phone needs one', async ({ page }) => {
  // Stands in for the phone's share sheet, which refuses the first time.
  await page.addInitScript(() => {
    const shared: string[] = []
    let refused = false
    Object.assign(window, { shared })
    navigator.canShare = () => true
    navigator.share = async (data) => {
      if (!refused) {
        refused = true
        throw new DOMException('Too late', 'NotAllowedError')
      }
      shared.push(...(data?.files ?? []).map((file) => `${file.name} ${file.type}`))
    }
  })
  await openSample(page)
  const share = page.getByRole('button', { name: 'Share', exact: true })
  await share.click()
  await expect(page.getByText('Your card is ready. Tap Share again.')).toBeVisible()
  await share.click()
  await expect(page.getByText('Your card is ready. Tap Share again.')).toBeHidden()
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { shared: string[] }).shared))
    .toEqual(['chat-wrapped-numbers.png image/png'])
})

test('can save a card after a font failed to load', async ({ page }) => {
  await page.route('**/*.woff2', (route) => route.abort())
  await openSample(page)
  await page.getByRole('button', { name: 'Save card' }).click()
  await expect(page.getByText('We could not make the image.')).toBeVisible()

  await page.unroute('**/*.woff2')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save card' }).click()
  await downloading
  await expect(page.getByText('We could not make the image.')).toBeHidden()
})

test('changes the year', async ({ page }) => {
  await openSample(page)
  await page.getByLabel('Year').selectOption('All time')
  await expect(page.getByRole('heading', { name: 'All time in numbers' })).toBeVisible()
})

test('says what is wrong with a file and lets you try again', async ({ page }) => {
  await page.goto('/')
  const input = page.getByLabel('Choose your chat export')
  await input.setInputFiles({ name: 'cat.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') })
  await expect(page.getByRole('alert')).toContainText('This is not a chat export.')
  await input.setInputFiles({
    name: 'list.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('milk'),
  })
  await expect(page.getByRole('alert')).toContainText('We could not find a WhatsApp chat')
  await input.setInputFiles(sample)
  await expect(page.getByRole('heading', { name: CARDS[0] })).toBeVisible()
})

test('opens the example, or says why it cannot', async ({ page, context }) => {
  await page.goto('/')
  await context.setOffline(true)
  await page.getByRole('button', { name: 'See an example' }).click()
  await expect(page.getByRole('alert')).toContainText('We could not load the example.')

  await context.setOffline(false)
  await page.reload()
  await page.getByRole('button', { name: 'See an example' }).click()
  await expect(page.getByRole('heading', { name: CARDS[0] })).toBeVisible()
})

test('works with only a keyboard', async ({ page }) => {
  await openSample(page)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Previous card' })).toBeFocused()
  await page.keyboard.press('Tab')
  const next = page.getByRole('button', { name: 'Next card' })
  for (const title of CARDS.slice(1)) {
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
  }
  await expect(next).toBeDisabled()
  await expect(next).toBeFocused()

  const save = page.getByRole('button', { name: 'Save card' })
  await save.focus()
  const downloading = page.waitForEvent('download')
  await page.keyboard.press('Enter')
  await downloading
  await expect(save).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Chat Wrapped' })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Choose your chat export')).toBeFocused()
})

test('searches the chat and goes back to the same card', async ({ page }) => {
  await openSample(page)
  await page.getByRole('button', { name: 'Next card' }).click()
  await page.getByRole('button', { name: 'Search' }).click()
  const dialog = page.getByRole('dialog', { name: 'Search' })
  // iPhones zoom in on fields with smaller text.
  for (const field of await dialog.locator('input, select').all()) {
    await expect(field).toHaveCSS('font-size', '16px')
  }
  await dialog.getByLabel('Search your chat').fill('who brought sunscreen?')
  await expect(dialog.getByRole('status')).toHaveText(/^\d+ found$/)
  await expect(dialog.locator('mark').first()).toHaveText('sunscreen')

  await dialog.getByLabel('Person').selectOption('Maya')
  await dialog.getByLabel('From').fill('2026-03-01')
  await dialog.getByLabel('To').fill('2026-03-31')
  await dialog.getByLabel('Search your chat').fill('')
  await expect(dialog.getByRole('listitem').first()).toContainText('Mar 2026')
  await expect(dialog.getByRole('listitem').first().locator('b')).toHaveText('Maya:')

  await dialog.getByLabel('Search your chat').fill('xylophone')
  await expect(dialog.getByRole('status')).toHaveText('Nothing found')

  await page.keyboard.press('Escape')
  // Chrome clears a search box on the first Escape.
  if (await dialog.isVisible()) await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: 'Search' })).toBeFocused()
  await expect(page.getByRole('heading', { name: 'The yapper' })).toBeVisible()
})

test('fits a phone held sideways', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 })
  await page.goto('/')
  // These dates can be read two ways, which adds a warning under the card.
  await page.getByLabel('Choose your chat export').setInputFiles({
    name: 'chat.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('01/02/2025, 10:00 - Ana: hello\n01/02/2026, 10:00 - Ben: hello'),
  })
  const close = page.getByRole('button', { name: 'Close' })
  await expect(close).toBeVisible()
  const bottom = (element: Element) => element.getBoundingClientRect().bottom
  const controls = await close.evaluate(bottom)
  expect(await page.locator('main').evaluate(bottom)).toBeGreaterThanOrEqual(controls)
})
