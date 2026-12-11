import { defineConfig } from 'vite'

export default defineConfig({
  // Keep HTML, JS imports and CSS URLs relative even when the repo is renamed.
  base: './',
  build: { chunkSizeWarningLimit: 620 },
})
