import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

const sample = fileURLToPath(new URL('../src/fixtures/sample-ios.txt', import.meta.url))

test('makes no request once the page has loaded, even offline', async ({ page, context }) => {
  await page.goto('/', { waitUntil: 'networkidle' })
  const requests: string[] = []
  // The page makes its images from data: and blob: addresses, which never leave the browser.
  context.on('request', (request) => {
    if (!/^(?:data|blob):/.test(request.url())) requests.push(request.url())
  })
  await context.setOffline(true)

  await page.getByLabel('Choose your chat export').setInputFiles(sample)
  await expect(page.getByRole('heading', { name: '2026 in numbers' })).toBeVisible()
  await page.getByLabel('Year').selectOption('All time')
  await expect(page.getByRole('heading', { name: 'All time in numbers' })).toBeVisible()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save card' }).click()
  await downloading
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByLabel('Search your chat').fill('sunscreen')
  await expect(page.locator('mark').first()).toBeVisible()

  expect(requests).toEqual([])
  const stored = await page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    databases: (await indexedDB.databases()).length,
    caches: (await caches.keys()).length,
    cookies: document.cookie,
  }))
  expect(stored).toEqual({ local: 0, session: 0, databases: 0, caches: 0, cookies: '' })
})

/** Tries to send something to another site, and says which rule stopped it. */
function trySending() {
  return new Promise<string>((resolve) => {
    addEventListener('securitypolicyviolation', (event) => {
      resolve((event as SecurityPolicyViolationEvent).effectiveDirective)
    })
    fetch('https://example.com/').then(
      () => resolve('sent'),
      () => setTimeout(() => resolve('failed without a rule'), 1000),
    )
  })
}

test('the browser blocks the page and the worker from sending data to other sites', async ({
  page,
}) => {
  await page.goto('/')
  const starting = page.waitForEvent('worker')
  await page.getByLabel('Choose your chat export').setInputFiles(sample)
  const worker = await starting
  await expect(page.getByRole('heading', { name: '2026 in numbers' })).toBeVisible()
  expect(await page.evaluate(trySending)).toBe('connect-src')
  expect(await worker.evaluate(trySending)).toBe('connect-src')
})

test('follows its own content policy', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })
  const response = await page.goto('/')
  expect(response?.headers()['content-security-policy']).toContain("default-src 'none'")
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveCount(1)
  await page.getByLabel('Choose your chat export').setInputFiles(sample)
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save card' }).click()
  await downloading
  await page.goto('/')
  await page.getByRole('link', { name: 'Privacy' }).click()
  await expect(page.getByRole('heading', { name: 'Privacy' })).toBeVisible()
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(page.getByRole('heading', { name: 'Chat Wrapped' })).toBeVisible()
  expect(problems).toEqual([])
})
