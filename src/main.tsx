import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { loadFontCss } from './export/fonts.ts'

// Fetch every font file now, so opening a chat never makes a request.
for (const face of document.fonts) void face.load()
void loadFontCss()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
