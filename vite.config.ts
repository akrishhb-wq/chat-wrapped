import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const path = (name: string) => fileURLToPath(new URL(name, import.meta.url))

// The live site's headers. `npm run preview` sends them too, so the browser tests use the real policy.
// It allows inline styles because saved cards are drawn from an SVG that has them.
const { headers } = JSON.parse(readFileSync(path('vercel.json'), 'utf8')) as {
  headers: [{ headers: { key: string; value: string }[] }]
}
const siteHeaders = Object.fromEntries(headers[0].headers.map(({ key, value }) => [key, value]))

/** Also writes the policy into each page, for hosts that cannot send headers. */
function pagePolicy(): Plugin {
  return {
    name: 'page-policy',
    // The dev server needs inline scripts.
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          // Browsers only accept this part as a header.
          content: siteHeaders['Content-Security-Policy']?.replace(/; frame-ancestors [^;]+/, ''),
        },
        injectTo: 'head-prepend',
      },
    ],
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), pagePolicy()],
  build: { rolldownOptions: { input: [path('index.html'), path('privacy.html')] } },
  preview: { headers: siteHeaders },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
  },
})
