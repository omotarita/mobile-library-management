import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// The font ships with the site (Latin letters only) instead of coming from
// Google Fonts: one less outside download, and it's cached with everything else.
import '@fontsource/atkinson-hyperlegible/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-700.css'
import '@fontsource/atkinson-hyperlegible/latin-400-italic.css'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Keep the app on the phone for fast, low-data repeat visits. Only on the
// built site: during development it would serve stale code.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js')
  })
}
