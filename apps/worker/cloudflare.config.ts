import { bindings, defineConfig, defineWorker, triggers } from 'cf/config';
import { maxRetries } from './src/metrics.ts';
const queueName = 'menteclara-analysis';
const appId = process.env['MC_APP_HYPERDRIVE_ID'] ?? 'f190490066d642149744b7e3a3934df9';
if (appId && !/^[a-f0-9]{32}$/.test(appId)) throw Error('Invalid MC_APP_HYPERDRIVE_ID');

const id = process.env['MC_HYPERDRIVE_ID'] ?? '2bf391bd46534c86afaacff4aba44316';
if (!id || !/^[a-f0-9]{32}$/.test(id)) throw new Error('Missing or invalid MC_HYPERDRIVE_ID');

export default defineConfig({
  worker: defineWorker({
    name: 'menteclara-unsch-api',
    entrypoint: './src/worker.ts',
    compatibilityDate: '2026-12-12',
    // fetch_redirect_error: the Brevo call uses redirect:'error' (same fix as AsistenciaQR).
    compatibilityFlags: ['nodejs_compat', 'fetch_redirect_error'],
    workersDev: false,
    previewUrls: false,
    observability: {
      redactQueryString: true,
      logs: { enabled: true, invocationLogs: false },
      traces: { enabled: false },
    },
    triggers: [
      triggers.queue({
        name: queueName,
        deadLetterQueue: 'menteclara-analysis-dlq',
        maxBatchSize: 1,
        maxBatchTimeout: 1,
        maxConcurrency: 1,
        maxRetries,
        retryDelay: 65,
      }),
    ],
    env: {
      AI: bindings.ai({ dev: { remote: true } }),
      ANALYSIS_QUEUE: bindings.queue({ name: queueName }),
      MC_MASTER_KEY: bindings.secret(),
      // Recovery mail (Brevo HTTPS API). Secrets live in .dev.vars / Cloudflare, never in git.
      BREVO_API_KEY: bindings.secret(),
      BREVO_FROM: bindings.secret(),
      APP_URL: bindings.secret(),
      ...(appId
        ? {
            APP_DB: bindings.hyperdrive({
              id: appId,
              dev: { remote: process.env['MC_REMOTE_DB'] === 'true' },
            }),
          }
        : {}),
      HYPERDRIVE: bindings.hyperdrive({
        id,
        dev: { remote: process.env['MC_REMOTE_DB'] === 'true' },
      }),
    },
  }),
});
