import 'reflect-metadata';
import { HealthResponseSchema } from '@campusmente/contracts';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureAppMiddleware } from '../src/app.factory';
import { AppModule } from '../src/app.module';

describe('Health endpoint (real NestJS HTTP app)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureAppMiddleware(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health returns 200 with contract-validated HealthResponse and hides x-powered-by', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const response = await request(server).get('/health').expect(200);

    expect(response.headers['x-powered-by']).toBeUndefined();
    const parsed = HealthResponseSchema.safeParse(response.body);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.status).toBe('ok');
      expect(parsed.data.service).toBe('menteclara-api');
    }
  });

  it('returns 404 on unknown routes', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    await request(server).get('/api/v1/nonexistent').expect(404);
  });
});
