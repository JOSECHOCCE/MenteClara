import { bindings, defineConfig, defineWorker } from 'cf/config';

export default defineConfig({
  worker: defineWorker({
    name: 'menteclara-unsch-web',
    entrypoint: './src/worker.ts',
    compatibilityDate: '2026-12-12',
    compatibilityFlags: ['nodejs_compat'],
    workersDev: false,
    previewUrls: false,
    assets: {
      htmlHandling: 'none',
      notFoundHandling: 'none',
      runWorkerFirst: ['/*', '!/_next/static/*'],
    },
    observability: { enabled: true },
    env: {
      ASSETS: bindings.assets(),
      // Same-origin API: the browser only talks to this Worker, which forwards /api/v1/* privately.
      API: bindings.worker({ worker: 'menteclara-unsch-api' }),
    },
  }),
});
