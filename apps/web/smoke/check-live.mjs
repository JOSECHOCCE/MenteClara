import assert from 'node:assert/strict';
import { cloudflare } from '@cloudflare/vite-plugin';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  plugins: [cloudflare()],
  server: { host: '127.0.0.1', port: 5379, strictPort: true },
});
let passed = false;
try {
  await server.listen();
  const response = await fetch('http://127.0.0.1:5379/check', {
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, 200);
  const result = await response.json();
  console.log('Deployed Worker checks', result);
  assert.deepEqual(result, {
    login: 200,
    form: true,
    csrf: 200,
    tokenPresent: true,
    cookieSecure: true,
  });
  passed = true;
} finally {
  // The remote binding can keep a websocket alive after Vite shuts down.
  const guard = setTimeout(() => process.exit(passed ? 0 : 1), 5000);
  guard.unref();
  await server.close();
}
