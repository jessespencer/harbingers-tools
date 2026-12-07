import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  // the Pi serves Punch List at /; the public Cloudflare build sets VITE_PUNCH_LIST_BASE=/punch-list/
  base: loadEnv(mode, '.', 'VITE_').VITE_PUNCH_LIST_BASE || '/',
  // In dev, `npm run dev:server` runs the sync server; Vite forwards /api to it.
  server: { port: 5173, proxy: { '/api': { target: 'http://localhost:4050' } } },
}))
