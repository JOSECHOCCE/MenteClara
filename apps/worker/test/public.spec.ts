import { expect, it } from 'vitest';
import api from '../src/worker';

const request = (path: string, method = 'GET') =>
  new Request('https://api.example.test' + path, { method });

it('exposes health but fails closed without a binding or on unsupported paths', async () => {
  const health = await api.fetch(request('/health'), {});
  expect(await health.json()).toMatchObject({ service: 'menteclara-api', processRole: 'api' });
  for (const path of [
    '/api/v1/public/faculties',
    '/api/v1/public/guide/status',
    '/api/v1/public/guide/steps',
    '/api/v1/auth/me',
  ]) {
    const response = await api.fetch(request(path), {});
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
  }
  expect((await api.fetch(request('/api/v1/public/faculties', 'POST'), {})).status).toBe(405);
});

it.runIf(process.env['MC_LOCAL_DB'])(
  'reads the public catalog and guide from local PostgreSQL',
  async () => {
    const connectionString = process.env['MC_LOCAL_DB']!;
    if (new URL(connectionString).hostname !== '127.0.0.1') throw Error('Local database only');
    for (const [route, field] of [
      ['faculties', 'faculties'],
      ['guide/steps', 'steps'],
      ['guide/status', 'locationName'],
    ] as const) {
      const res = await api.fetch(request('/api/v1/public/' + route), {
        HYPERDRIVE: { connectionString },
      });
      expect(res.status, route).toBe(200);
      expect(await res.json()).toHaveProperty(field);
    }
  },
);
