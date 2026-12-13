import { cloudflare } from '@cloudflare/vite-plugin';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [cloudflare()],
  // The workspace package emits CommonJS for Nest. Workerd needs ESM in dev.
  resolve: {
    alias: {
      '@campusmente/contracts': fileURLToPath(
        new URL('../../packages/contracts/src/index.ts', import.meta.url),
      ),
    },
  },
});
