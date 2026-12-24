import { defineConfig } from 'vite';

// `base: './'` lets the built site run from any sub-path (GitHub Pages, a USB stick, etc.).
export default defineConfig({
  base: './',
  // Never inline assets as data: URIs; the Content-Security-Policy in vercel.json blocks data: fonts.
  build: { target: 'es2022', chunkSizeWarningLimit: 2000, assetsInlineLimit: 0 },
});
