import { Client } from 'pg';
import { analyze } from './analysis';
import { measureRequest } from './metrics';
import {
  HealthResponseSchema,
  PublicFacultiesResponseSchema,
  PublicGuideStatusResponseSchema,
  PublicGuideStepsResponseSchema,
} from '@campusmente/contracts';

import { privateApi, type PrivateEnv } from './private';
type Env = PrivateEnv & { HYPERDRIVE?: { connectionString: string } };

const queries = new Map([
  [
    '/api/v1/public/faculties',
    `
    SELECT f.id, f.code, f.name,
      COALESCE(json_agg(json_build_object('id', s.id, 'code', s.code, 'name', s.name)
        ORDER BY s.name) FILTER (WHERE s.id IS NOT NULL), '[]') AS schools
    FROM faculties f LEFT JOIN schools s ON s.faculty_id = f.id AND s.is_active
    WHERE f.is_active GROUP BY f.id ORDER BY f.name`,
  ],
  [
    '/api/v1/public/guide/steps',
    `
    SELECT id, step_number AS "stepNumber", slug, title, summary,
      instructions_md AS "instructionsMd", image_key AS "imageKey",
      image_cdn_url AS "imageCdnUrl", location_hint AS "locationHint",
      required_documents AS "requiredDocuments", is_published AS "isPublished",
      updated_at AS "updatedAt"
    FROM wellness_guide_steps WHERE is_published ORDER BY step_number`,
  ],
  [
    '/api/v1/public/guide/status',
    `
    SELECT is_open_today AS "isOpenToday", attention_hours AS "attentionHours",
      location_name AS "locationName", location_reference AS "locationReference",
      announcement_banner AS "announcementBanner", emergency_phone_unsch AS "emergencyPhoneUnsch",
      updated_at AS "updatedAt" FROM service_status WHERE id = 1`,
  ],
]);

function failure(statusCode: number, message: string) {
  return Response.json(
    {
      statusCode,
      errorCode: statusCode >= 500 ? 'INTERNAL_ERROR' : 'VALIDATION_ERROR',
      message,
      requestId: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
    },
    {
      status: statusCode,
      headers: { 'Cache-Control': 'no-store', ...(statusCode === 405 ? { Allow: 'GET' } : {}) },
    },
  );
}

function catalog(data: unknown, ttl: number) {
  return Response.json(data, { headers: { 'Cache-Control': 'public, max-age=' + ttl } });
}

const api = {
  async fetch(
    request: Request,
    env: Env,
    execution?: { waitUntil(task: Promise<void>): void },
  ): Promise<Response> {
    const path = new URL(request.url).pathname;
    const sql = queries.get(path);
    if (!sql && path !== '/health') {
      if (
        path.startsWith('/api/v1/') &&
        env.APP_DB &&
        env.MC_MASTER_KEY &&
        env.MC_MASTER_KEY.length >= 43
      ) {
        return privateApi(request, env.APP_DB.connectionString, env.MC_MASTER_KEY, env, execution);
      }
      return failure(
        path.startsWith('/api/v1/') ? 503 : 404,
        'Ruta no disponible en este servicio.',
      );
    }
    if (request.method !== 'GET') return failure(405, 'Se requiere GET.');
    if (!sql) {
      return Response.json(
        HealthResponseSchema.parse({
          status: 'ok',
          service: 'menteclara-api',
          version: '2.0.0',
          processRole: 'api',
          timestamp: new Date().toISOString(),
        }),
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }
    if (!env.HYPERDRIVE) return failure(503, 'Catálogo no disponible.');
    const client = new Client({
      connectionString: env.HYPERDRIVE.connectionString,
      connectionTimeoutMillis: 5000,
      query_timeout: 8000,
    });
    try {
      await client.connect();
      const { rows } = await client.query(sql);
      if (path === '/api/v1/public/faculties') {
        return catalog(PublicFacultiesResponseSchema.parse({ faculties: rows }), 3600);
      }
      const items = rows.map((row) => ({
        ...row,
        updatedAt: row.updatedAt.toISOString(),
      }));
      if (path === '/api/v1/public/guide/steps') {
        return catalog(
          PublicGuideStepsResponseSchema.parse({ steps: items, cachedTtlSeconds: 3600 }),
          3600,
        );
      }
      if (!items.length) return failure(404, 'Estado de Bienestar aún no configurado.');
      return catalog(PublicGuideStatusResponseSchema.parse(items[0]), 300);
    } catch {
      return failure(503, 'Catálogo no disponible.');
    } finally {
      await client.end().catch(() => undefined);
    }
  },
};

export default {
  queue: analyze,
  fetch(...args: Parameters<typeof api.fetch>) {
    return measureRequest(() => api.fetch(...args));
  },
};
