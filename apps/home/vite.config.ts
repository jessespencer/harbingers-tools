import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // the home page owns /; every tool lives at /<tool>/
  base: '/',
  server: { port: 5172 },
})
