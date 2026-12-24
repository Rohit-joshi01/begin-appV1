import { fileURLToPath } from 'node:url';
import { reactRouter } from '@react-router/dev/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [reactRouter()],
  resolve: {
    alias: {
      '~': fileURLToPath(new URL('./src', import.meta.url)),
      // The designed artwork lives once, in the repository's assest/ folder.
      '@assets': fileURLToPath(new URL('../../assest', import.meta.url)),
    },
  },
  server: { port: 5173, strictPort: true },
  css: {
    modules: { localsConvention: 'camelCaseOnly' },
  },
});
