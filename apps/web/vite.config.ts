import { fileURLToPath } from 'node:url';
import { cloudflare } from '@cloudflare/vite-plugin';
import { reactRouter } from '@react-router/dev/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    // Runs SSR inside workerd (dev, preview and build) with the bindings from wrangler.jsonc.
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    reactRouter(),
  ],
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
