import { describe, expect, it, vi } from 'vitest';

vi.mock('vinext/server/fetch-handler', () => ({
  default: { fetch: async () => new Response('app') },
}));

import worker from '../src/worker';

const env = { API: { fetch: async () => new Response('api') } };
const call = (path: string) => worker.fetch(new Request(`https://x.test${path}`), env, {});

describe('web gateway worker', () => {
  it('redirects the public domain to HTTPS before forwarding', async () => {
    const response = await worker.fetch(new Request('http://menteclara.world/login'), env, {});
    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe('https://menteclara.world/login');
  });

  it('forwards /api/v1 to the private API binding', async () => {
    expect(await (await call('/api/v1/auth/csrf')).text()).toBe('api');
    expect(await (await call('/api/v1')).text()).toBe('api');
  });

  it('serves everything else from the app', async () => {
    expect(await (await call('/login')).text()).toBe('app');
    expect(await (await call('/api/v10')).text()).toBe('app');
  });
});
