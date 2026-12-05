import { execFile } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

const execFileAsync = promisify(execFile);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

const POSTGRES_PORT = Number(process.env['POSTGRES_PORT'] ?? 5433);
const REDIS_PORT = Number(process.env['REDIS_PORT'] ?? 6379);
const MAILPIT_SMTP_PORT = Number(process.env['MAILPIT_SMTP_PORT'] ?? 1025);
const MAILPIT_UI_PORT = Number(process.env['MAILPIT_UI_PORT'] ?? 8025);

function probeTcp(
  port: number,
  payload?: string,
  waitForData = true,
  closePayload?: string,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    let buffer = '';
    let settled = false;

    const finish = (value: string) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    socket.setTimeout(3000);
    socket.on('connect', () => {
      if (payload) {
        socket.write(payload);
        return;
      }
      if (!waitForData) {
        socket.end();
        finish('connected');
      }
    });
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      if (closePayload !== undefined) {
        socket.end(closePayload);
        finish(buffer);
        return;
      }
      socket.end();
    });
    socket.on('end', () => finish(buffer));
    socket.on('timeout', () => {
      socket.destroy();
      if (!settled) {
        settled = true;
        reject(new Error(`TCP timeout connecting to 127.0.0.1:${port}`));
      }
    });
    socket.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });
}

describe('MC-003 Local Docker Infrastructure (Postgres pgvector, Redis, Mailpit)', () => {
  it('reaches PostgreSQL 16 TCP port and confirms vector + pgcrypto extensions', async () => {
    await expect(probeTcp(POSTGRES_PORT, undefined, false)).resolves.toBe('connected');

    const { stdout } = await execFileAsync(
      'docker',
      [
        'compose',
        'exec',
        '-T',
        'postgres',
        'sh',
        '-c',
        'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT string_agg(extname, \',\') FROM (SELECT extname FROM pg_extension WHERE extname IN (\'vector\',\'pgcrypto\') ORDER BY extname) t;"',
      ],
      { cwd: REPO_ROOT },
    );
    expect(stdout.trim()).toBe('pgcrypto,vector');
  }, 15_000);

  it('responds +PONG over Redis TCP and has appendonly persistence enabled', async () => {
    const pong = await probeTcp(REDIS_PORT, '*1\r\n$4\r\nPING\r\n');
    expect(pong.trim()).toBe('+PONG');

    const info = await probeTcp(REDIS_PORT, '*2\r\n$4\r\nINFO\r\n$11\r\npersistence\r\n');
    expect(info).toContain('aof_enabled:1');
  });

  it('serves Mailpit SMTP banner on 1025 and Web API info on 8025', async () => {
    const banner = await probeTcp(MAILPIT_SMTP_PORT, undefined, true, 'QUIT\r\n');
    expect(banner).toMatch(/^220 /);

    const response = await fetch(`http://127.0.0.1:${MAILPIT_UI_PORT}/api/v1/info`, {
      signal: AbortSignal.timeout(5000),
    });
    expect(response.status).toBe(200);
  }, 15_000);

  it('reports healthy status for postgres, redis and mailpit containers', async () => {
    const { stdout } = await execFileAsync('docker', ['compose', 'ps', '--format', 'json'], {
      cwd: REPO_ROOT,
    });
    const rows = stdout
      .trim()
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => JSON.parse(line) as { Service: string; Health: string; State: string });

    const byService = new Map(rows.map((r) => [r.Service, r]));
    for (const service of ['postgres', 'redis', 'mailpit']) {
      const container = byService.get(service);
      expect(container?.State).toBe('running');
      expect(container?.Health).toBe('healthy');
    }
  }, 15_000);
});
