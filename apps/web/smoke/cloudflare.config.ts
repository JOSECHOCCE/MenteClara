import { bindings, defineConfig, defineWorker } from 'cf/config';

// Local-only CI harness. Its binding targets the published web Worker, including its API gateway.
export default defineConfig({
  worker: defineWorker({
    name: 'menteclara-ci-probe',
    entrypoint: './probe.js',
    compatibilityDate: '2026-12-12',
    workersDev: false,
    previewUrls: false,
    env: {
      WEB: bindings.worker({ worker: 'menteclara-unsch-web', dev: { remote: true } }),
    },
  }),
});
