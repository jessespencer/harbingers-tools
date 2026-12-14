import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // served at /patchbay/ by the tools server (the home page owns /)
  base: '/patchbay/',
  // `npm run dev:server` runs the tools server; Vite forwards /api to it
  server: { port: 5174, proxy: { '/api': { target: 'http://localhost:4050' } } },
})
