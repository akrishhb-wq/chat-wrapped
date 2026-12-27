import { defineConfig, devices } from '@playwright/test'

const PORT = 4183

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  use: {
    ...devices['Pixel 7'],
    baseURL: `http://localhost:${PORT}`,
    // Uses the Google Chrome already on the computer, so there is no browser to download.
    channel: 'chrome',
  },
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
  },
})
