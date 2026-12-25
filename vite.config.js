import { defineConfig } from 'vite';

// Production is served from GitHub Pages at
// https://bendrover81.github.io/getaway/
export default defineConfig({
  base: '/getaway/',
  server: {
    host: true, // lets you open the dev server from a phone on the same Wi-Fi
  },
  build: {
    // Phaser itself is ~1.2 MB minified; hide Vite's default 500 kB size warning.
    // Phaser plus the XPR Web SDK land above the old 1500 kB budget.
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      input: {
        main: 'index.html',
        demo: 'demo.html',
        howItWorks: 'how-it-works.html',
      },
    },
  },
});
