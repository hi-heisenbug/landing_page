import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 700,   // three.js is one ~620 kB chunk (166 kB gzip); fine for a one-screen page
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),   // the site; protos/ are design history, served by `npm run dev` only
      },
    },
  },
});
