import { defineConfig } from 'vite';

// `base: './'` lets the built site run from any sub-path (GitHub Pages, a USB stick, etc.).
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
