import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // In dev, `npm run dev:server` runs the sync server; Vite forwards /api to it.
  server: { port: 5173, proxy: { '/api': { target: 'http://localhost:4050' } } },
})
