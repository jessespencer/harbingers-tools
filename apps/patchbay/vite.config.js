import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // served at /patchbay/ by the tools server (Punch List's owns /)
  base: '/patchbay/',
  server: { port: 5174 },
})
