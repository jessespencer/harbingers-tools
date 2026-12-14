import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // served at /punch-list/ by the tools server and the public site (the home page owns /)
  base: '/punch-list/',
  // In dev, `npm run dev:server` runs the sync server; Vite forwards /api to it.
  server: { port: 5173, proxy: { '/api': { target: 'http://localhost:4050' } } },
})
