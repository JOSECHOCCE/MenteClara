import 'reflect-metadata';
import http from 'node:http';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AppModule } from '../../src/app.module';
import { AI_ROUTER_PORT, type AiRouterPort } from '../../src/core/ports/ai-router.port';
import { CloudflareAiGatewayAdapter } from '../../src/infrastructure/ai/cloudflare-ai-gateway.adapter';

const StructuredReflectionSchema = z.object({
  summary: z.string().min(5),
  nextAction: z.string().min(5),
});
type StructuredReflection = z.infer<typeof StructuredReflectionSchema>;

interface GatewayRequestRecord {
  method: string;
  url: string;
  headers: http.IncomingHttpHeaders;
  bodyJson: Record<string, unknown>;
}

type RouteHandler = (req: GatewayRequestRecord, res: http.ServerResponse) => Promise<void> | void;

class EphemeralAiGatewayServer {
  readonly requests: GatewayRequestRecord[] = [];
  private server: http.Server | null = null;
  private handler: RouteHandler = (_req, res) => {
    res.writeHead(404);
    res.end();
  };
  baseUrl = '';

  setHandler(handler: RouteHandler): void {
    this.handler = handler;
  }

  reset(): void {
    this.requests.length = 0;
  }

  async start(): Promise<void> {
    this.server = http.createServer((req, res) => {
      void this.dispatch(req, res);
    });
    await new Promise<void>((resolve) => {
      this.server?.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = this.server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind ephemeral AI Gateway server');
    }
    this.baseUrl = `http://127.0.0.1:${addr.port}/v1/test-account/menteclara-ai-gw`;
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    await new Promise<void>((resolve) => {
      this.server?.close(() => resolve());
    });
    this.server = null;
  }

  private async dispatch(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
    }
    const rawBody = Buffer.concat(chunks).toString('utf8');
    const bodyJson = rawBody.length > 0 ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
    const record: GatewayRequestRecord = {
      method: req.method ?? 'POST',
      url: req.url ?? '/',
      headers: req.headers,
      bodyJson,
    };
    this.requests.push(record);
    await this.handler(record, res);
  }
}

describe('MC-AI-001 CloudflareAiGatewayAdapter & ModelRouter (real HTTP failover & telemetry)', () => {
  let gateway: EphemeralAiGatewayServer;

  beforeAll(async () => {
    gateway = new EphemeralAiGatewayServer();
    await gateway.start();
  });

  afterAll(async () => {
    await gateway.stop();
  });

  beforeEach(() => {
    gateway.reset();
  });

  function createAdapter(overrides?: { aiEnabled?: boolean }): CloudflareAiGatewayAdapter {
    return new CloudflareAiGatewayAdapter({
      aiEnabled: overrides?.aiEnabled ?? true,
      gatewayBaseUrl: gateway.baseUrl,
      geminiApiKey: 'test-gemini-key',
      groqApiKey: 'test-groq-key',
      reasoningPrimary: 'gemini-2.5-pro',
      reasoningFallback: 'gemini-2.5-flash',
      fastPrimary: 'gemini-2.5-flash',
      fastFallback: 'llama-3.3-70b-versatile',
      embeddingModel: 'text-embedding-004',
    });
  }

  it('routes REASONING to gemini-2.5-pro with telemetry + cf-aig-cache-status HIT detection', async () => {
    gateway.setHandler((req, res) => {
      expect(req.url).toContain('/google-ai-studio/v1beta/models/gemini-2.5-pro:generateContent');
      expect(req.headers['x-goog-api-key']).toBe('test-gemini-key');
      res.writeHead(200, {
        'content-type': 'application/json',
        'cf-aig-cache-status': 'HIT',
      });
      res.end(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      summary: 'Síntesis empática estructurada de cinco dimensiones.',
                      nextAction: 'Practica respiración 4-4-4-4 hoy por 3 minutos.',
                    }),
                  },
                ],
              },
            },
          ],
          usageMetadata: { totalTokenCount: 342 },
        }),
      );
    });

    const adapter = createAdapter();
    const result = await adapter.generateStructured<StructuredReflection>({
      tier: 'REASONING',
      systemPrompt: 'Eres un orientador universitario UNSCH.',
      userPrompt: 'Evalúa puntajes moderados de ansiedad.',
      schema: StructuredReflectionSchema,
      fallbackFactory: () => ({ summary: 'fallback', nextAction: 'fallback action' }),
    });

    expect(result.data.summary).toContain('Síntesis empática');
    expect(result.telemetry.modelUsed).toBe('gemini-2.5-pro');
    expect(result.telemetry.providerUsed).toBe('google-ai-studio');
    expect(result.telemetry.tierUsed).toBe('REASONING');
    expect(result.telemetry.gatewayCached).toBe(true);
    expect(result.telemetry.totalTokens).toBe(342);
    expect(result.telemetry.fallbackUsed).toBe(false);
    expect(result.telemetry.usedLocalFallback).toBe(false);
    expect(result.telemetry.latencyMs).toBeGreaterThanOrEqual(0);
    expect(adapter.getMetricsSnapshot()).toMatchObject({
      totalRequests: 1,
      cacheHits: 1,
      primarySuccesses: 1,
      secondaryFallbacks: 0,
      localFallbacks: 0,
    });
  });

  it('fails over FAST tier from Gemini Flash (429) to Groq Llama-3.3-70B automatically', async () => {
    gateway.setHandler((req, res) => {
      if (req.url.includes('gemini-2.5-flash')) {
        res.writeHead(429, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'Rate limit exceeded' }));
        return;
      }

      expect(req.url).toContain('/groq/openai/v1/chat/completions');
      expect(req.headers.authorization).toBe('Bearer test-groq-key');
      expect(req.bodyJson['model']).toBe('llama-3.3-70b-versatile');
      res.writeHead(200, { 'content-type': 'application/json', 'cf-aig-cache-status': 'MISS' });
      res.end(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  summary: 'Reformulación realista generada por Groq.',
                  nextAction: 'Divide tu tarea de tesis en un bloque de 20 minutos.',
                }),
              },
            },
          ],
          usage: { total_tokens: 185 },
        }),
      );
    });

    const adapter = createAdapter();
    const result = await adapter.generateStructured<StructuredReflection>({
      tier: 'FAST',
      systemPrompt: 'Guía de reestructuración cognitiva breve.',
      userPrompt: 'Siento que voy a jalar todo el ciclo.',
      schema: StructuredReflectionSchema,
      fallbackFactory: () => ({ summary: 'fallback', nextAction: 'fallback action' }),
    });

    expect(gateway.requests).toHaveLength(2);
    expect(result.data.summary).toContain('Groq');
    expect(result.telemetry.modelUsed).toBe('llama-3.3-70b-versatile');
    expect(result.telemetry.providerUsed).toBe('groq');
    expect(result.telemetry.tierUsed).toBe('FAST');
    expect(result.telemetry.gatewayCached).toBe(false);
    expect(result.telemetry.totalTokens).toBe(185);
    expect(result.telemetry.fallbackUsed).toBe(true);
    expect(result.telemetry.usedLocalFallback).toBe(false);
    expect(result.telemetry.attempts).toHaveLength(2);
    expect(result.telemetry.attempts[0]?.status).toBe('HTTP_ERROR');
    expect(result.telemetry.attempts[0]?.httpStatus).toBe(429);
    expect(result.telemetry.attempts[1]?.status).toBe('OK');
  });

  it('fails over on real timeout and degrades gracefully to deterministic AI_FALLBACK when both providers fail', async () => {
    gateway.setHandler(async (req, res) => {
      if (req.url.includes('gemini-2.5-pro')) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        if (!res.writableEnded) {
          res.writeHead(200);
          res.end('{}');
        }
        return;
      }
      res.writeHead(503, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'Service Unavailable' }));
    });

    const adapter = createAdapter();
    const result = await adapter.generateStructured<StructuredReflection>({
      tier: 'REASONING',
      systemPrompt: 'Orientador preventivo.',
      userPrompt: 'Analizar resultados.',
      schema: StructuredReflectionSchema,
      timeoutMs: 80,
      fallbackFactory: () => ({
        summary: 'Guía determinista local validada UNSCH.',
        nextAction: 'Consulta la Guía Visual de Bienestar Universitario UNSCH.',
      }),
    });

    expect(result.data.summary).toBe('Guía determinista local validada UNSCH.');
    expect(result.telemetry.modelUsed).toBe('AI_FALLBACK');
    expect(result.telemetry.providerUsed).toBe('local-fallback');
    expect(result.telemetry.fallbackUsed).toBe(true);
    expect(result.telemetry.usedLocalFallback).toBe(true);
    expect(result.telemetry.attempts[0]?.status).toBe('TIMEOUT');
    expect(result.telemetry.attempts[1]?.status).toBe('HTTP_ERROR');
    expect(adapter.getMetricsSnapshot().localFallbacks).toBe(1);
  });

  it('generates 768-dim embeddings via Cloudflare AI Gateway and degrades cleanly on failure', async () => {
    const sampleVec = Array.from({ length: 768 }, (_, idx) => Number((idx / 768).toFixed(4)));
    gateway.setHandler((req, res) => {
      expect(req.url).toContain(
        '/google-ai-studio/v1beta/models/text-embedding-004:batchEmbedContents',
      );
      expect(req.headers['cf-aig-cache-ttl']).toBe('3600');
      res.writeHead(200, { 'content-type': 'application/json', 'cf-aig-cache-status': 'HIT' });
      res.end(
        JSON.stringify({
          embeddings: [{ values: sampleVec }],
        }),
      );
    });

    const adapter = createAdapter();
    const okEmbed = await adapter.embedTexts({
      texts: ['insomnio por estudiar de madrugada antes de parciales'],
    });
    expect(okEmbed.fallbackUsed).toBe(false);
    expect(okEmbed.gatewayCached).toBe(true);
    expect(okEmbed.dimensions).toBe(768);
    expect(okEmbed.vectors).toHaveLength(1);
    expect(okEmbed.vectors[0]).toHaveLength(768);

    const disabledAdapter = createAdapter({ aiEnabled: false });
    const disabledEmbed = await disabledAdapter.embedTexts({ texts: ['texto prueba'] });
    expect(disabledEmbed.fallbackUsed).toBe(true);
    expect(disabledEmbed.vectors).toEqual([]);
  });

  it('wires AI_ROUTER_PORT globally in AppModule with safe AI_FALLBACK when AI_ENABLED=false', async () => {
    const prevAiEnabled = process.env['AI_ENABLED'];
    process.env['AI_ENABLED'] = 'false';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    try {
      const router = moduleRef.get<AiRouterPort>(AI_ROUTER_PORT);
      expect(router).toBeDefined();
      const result = await router.generateStructured<StructuredReflection>({
        tier: 'FAST',
        systemPrompt: 'sys',
        userPrompt: 'usr',
        schema: StructuredReflectionSchema,
        fallbackFactory: () => ({
          summary: 'Respuesta determinista con AI_ENABLED=false.',
          nextAction: 'Continúa con respiración guiada.',
        }),
      });
      expect(result.telemetry.usedLocalFallback).toBe(true);
      expect(result.telemetry.modelUsed).toBe('AI_FALLBACK');
    } finally {
      await moduleRef.close();
      if (prevAiEnabled === undefined) {
        delete process.env['AI_ENABLED'];
      } else {
        process.env['AI_ENABLED'] = prevAiEnabled;
      }
    }
  });
});
