import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { casiSeo } from './vite-plugins/seo';

// Relative base ('./') makes the build work from any sub-folder (GitHub Pages
// project sites, plain hosting, file previews). Override with VITE_BASE=/path/ if needed.
export default defineConfig({
  base: process.env.VITE_BASE || './',
  plugins: [react(), casiSeo()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three';
          if (id.includes('@react-three')) return 'r3f';
        },
      },
    },
  },
  server: { host: '127.0.0.1', port: 5173 },
});
