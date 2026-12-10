import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Served from the root of the domain (Cloudflare Pages), so the default
// base path ('/') is correct — no override needed.
export default defineConfig({
  plugins: [react()],
})
