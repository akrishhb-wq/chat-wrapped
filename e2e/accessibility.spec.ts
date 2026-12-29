import { fileURLToPath } from 'node:url'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const sample = fileURLToPath(new URL('../src/fixtures/sample-ios.txt', import.meta.url))

/** Checks labels, contrast, headings and more with axe. */
async function problems(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  return violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(' ')}`)
}

test('the start and privacy pages are accessible', async ({ page }) => {
  await page.goto('/')
  await page.getByText('How do I export my chat?').click()
  expect(await problems(page)).toEqual([])
  await page.goto('/privacy.html')
  expect(await problems(page)).toEqual([])
})

test('every card and the search are accessible', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Choose your chat export').setInputFiles(sample)
  for (let card = 1; card <= 8; card++) {
    await expect(page.getByText(`Card ${card} of 8`)).toBeAttached()
    expect(await problems(page)).toEqual([])
    await page.keyboard.press('ArrowRight')
  }
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByLabel('Search your chat').fill('sunscreen')
  await expect(page.locator('mark').first()).toBeVisible()
  expect(await problems(page)).toEqual([])
})
