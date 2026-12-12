import { bindings, defineConfig, defineWorker } from 'cf/config';

const id = process.env['MC_HYPERDRIVE_ID'] ?? '2bf391bd46534c86afaacff4aba44316';
if (!id || !/^[a-f0-9]{32}$/.test(id)) throw new Error('Missing or invalid MC_HYPERDRIVE_ID');

export default defineConfig({
  worker: defineWorker({
    name: 'menteclara-unsch-api',
    entrypoint: './src/worker.ts',
    compatibilityDate: '2026-12-12',
    compatibilityFlags: ['nodejs_compat'],
    workersDev: false,
    previewUrls: false,
    observability: { enabled: true, traces: { enabled: true } },
    env: {
      HYPERDRIVE: bindings.hyperdrive({
        id,
        dev: { remote: process.env['MC_REMOTE_DB'] === 'true' },
      }),
    },
  }),
});
