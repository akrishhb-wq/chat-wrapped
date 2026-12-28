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

/**
 * Tags that show a picture when someone shares a link. The picture needs a full
 * address, so they are only added when the site's address is known. Vercel sets it.
 */
function linkPreview(): Plugin {
  const { SITE_URL, VERCEL_PROJECT_PRODUCTION_URL: vercel } = process.env
  const site = SITE_URL ?? (vercel && `https://${vercel}`)
  return {
    name: 'link-preview',
    apply: 'build',
    transformIndexHtml(_html, { path: page }) {
      if (!site || page !== '/index.html') return []
      const tags = {
        'og:type': 'website',
        'og:title': 'Chat Wrapped',
        'og:description': 'Story cards for your group chat, made entirely in your browser.',
        'og:url': new URL('/', site).href,
        'og:image': new URL('/preview.png', site).href,
        'og:image:width': '1200',
        'og:image:height': '630',
        'og:image:alt': 'Three story cards made from a fake group chat',
      }
      return [
        ...Object.entries(tags).map(([property, content]) => ({
          tag: 'meta',
          attrs: { property, content },
        })),
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
      ]
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), pagePolicy(), linkPreview()],
  build: { rolldownOptions: { input: [path('index.html'), path('privacy.html')] } },
  preview: { headers: siteHeaders },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
  },
})
