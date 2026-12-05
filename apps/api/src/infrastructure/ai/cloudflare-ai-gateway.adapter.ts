import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  type AiRouteAttemptRecord,
  type AiRouterMetricsSnapshot,
  type AiRouterPort,
  type EmbedTextsInput,
  type EmbedTextsResult,
  type GenerateStructuredInput,
  type GenerateStructuredResult,
} from '../../core/ports/ai-router.port';
import {
  type AiRouteCandidate,
  DEFAULT_EMBEDDING_CACHE_TTL_SECONDS,
  DEFAULT_EMBEDDING_DIMENSIONS,
  DEFAULT_EMBEDDING_TIMEOUT_MS,
  buildTierRouteChain,
  extractJsonObjectFromModelText,
  resolveCloudflareGatewayBaseUrl,
  resolveDefaultTimeoutForTier,
} from './model-router.policy';

export const AI_GATEWAY_OPTIONS = Symbol('AI_GATEWAY_OPTIONS');

export interface AiGatewayAdapterOptions {
  aiEnabled?: boolean;
  gatewayBaseUrl?: string;
  accountId?: string;
  gatewaySlug?: string;
  geminiApiKey?: string;
  groqApiKey?: string;
  reasoningPrimary?: string;
  reasoningFallback?: string;
  fastPrimary?: string;
  fastFallback?: string;
  embeddingModel?: string;
}

interface ProviderCallResult {
  rawText: string;
  totalTokens: number;
  gatewayCached: boolean;
}

class GatewayHttpError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'GatewayHttpError';
  }
}

class GatewayTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Timeout excedido tras ${timeoutMs} ms al invocar la pasarela IA.`);
    this.name = 'GatewayTimeoutError';
  }
}

function isUsableSecret(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && !trimmed.startsWith('replace-with-');
}

function parseAiEnabledFlag(explicit?: boolean, envRaw?: string): boolean {
  if (typeof explicit === 'boolean') {
    return explicit;
  }
  return envRaw?.trim().toLowerCase() === 'true';
}

function isCacheHitHeader(headers: Headers): boolean {
  const status = headers.get('cf-aig-cache-status');
  return status !== null && status.trim().toUpperCase() === 'HIT';
}

/**
 * Adaptador HTTP real de `AiRouterPort` sobre Cloudflare AI Gateway con enrutamiento `ModelRouter`
 * (`REASONING` / `FAST` / `EMBEDDING`), conmutación automática y modo seguro `AI_FALLBACK`.
 */
@Injectable()
export class CloudflareAiGatewayAdapter implements AiRouterPort {
  private readonly rawOptions: AiGatewayAdapterOptions;
  private totalRequests = 0;
  private cacheHits = 0;
  private primarySuccesses = 0;
  private secondaryFallbacks = 0;
  private localFallbacks = 0;
  private totalLatencyMs = 0;

  constructor(@Optional() @Inject(AI_GATEWAY_OPTIONS) options?: AiGatewayAdapterOptions) {
    this.rawOptions = options ?? {};
  }

  async generateStructured<T>(
    input: GenerateStructuredInput<T>,
  ): Promise<GenerateStructuredResult<T>> {
    const startedAt = Date.now();
    const attempts: AiRouteAttemptRecord[] = [];
    const config = this.resolveRuntimeConfig();
    const timeoutMs = input.timeoutMs ?? resolveDefaultTimeoutForTier(input.tier);

    if (!config.aiEnabled || !config.gatewayBaseUrl) {
      attempts.push({
        provider: 'local-fallback',
        model: 'AI_FALLBACK',
        status: 'SKIPPED',
        durationMs: 0,
        errorSummary: !config.aiEnabled
          ? 'AI_ENABLED=false'
          : 'Cloudflare AI Gateway no configurado.',
      });
      return this.buildLocalFallbackResult(input, startedAt, attempts);
    }

    const chain = buildTierRouteChain(input.tier, {
      reasoningPrimary: config.reasoningPrimary,
      reasoningFallback: config.reasoningFallback,
      fastPrimary: config.fastPrimary,
      fastFallback: config.fastFallback,
    });

    for (let index = 0; index < chain.length; index += 1) {
      const candidate = chain[index] as AiRouteCandidate;
      const attemptStart = Date.now();
      const apiKey = candidate.provider === 'groq' ? config.groqApiKey : config.geminiApiKey;

      if (!isUsableSecret(apiKey)) {
        attempts.push({
          provider: candidate.provider,
          model: candidate.model,
          status: 'SKIPPED',
          durationMs: 0,
          errorSummary: `Credencial ausente para ${candidate.provider}.`,
        });
        continue;
      }

      try {
        const providerResponse =
          candidate.provider === 'groq'
            ? await this.callGroqChat(config.gatewayBaseUrl, apiKey, candidate, input, timeoutMs)
            : await this.callGeminiGenerateContent(
                config.gatewayBaseUrl,
                apiKey,
                candidate,
                input,
                timeoutMs,
              );

        let parsedData: T;
        try {
          const rawJson = extractJsonObjectFromModelText(providerResponse.rawText);
          parsedData = input.schema.parse(rawJson);
        } catch (schemaError) {
          attempts.push({
            provider: candidate.provider,
            model: candidate.model,
            status: 'SCHEMA_ERROR',
            durationMs: Date.now() - attemptStart,
            errorSummary:
              schemaError instanceof Error ? schemaError.message.slice(0, 180) : 'Invalid JSON',
          });
          continue;
        }

        const attemptDuration = Date.now() - attemptStart;
        attempts.push({
          provider: candidate.provider,
          model: candidate.model,
          status: 'OK',
          httpStatus: 200,
          durationMs: attemptDuration,
        });

        const totalLatency = Date.now() - startedAt;
        const usedSecondary = index > 0;
        this.recordMetrics(totalLatency, providerResponse.gatewayCached, usedSecondary, false);

        return {
          data: parsedData,
          telemetry: {
            modelUsed: candidate.model,
            providerUsed: candidate.provider,
            tierUsed: input.tier,
            latencyMs: totalLatency,
            gatewayCached: providerResponse.gatewayCached,
            totalTokens: providerResponse.totalTokens,
            fallbackUsed: usedSecondary,
            usedLocalFallback: false,
            attempts,
          },
        };
      } catch (error) {
        const attemptDuration = Date.now() - attemptStart;
        if (error instanceof GatewayTimeoutError) {
          attempts.push({
            provider: candidate.provider,
            model: candidate.model,
            status: 'TIMEOUT',
            durationMs: attemptDuration,
            errorSummary: error.message,
          });
        } else if (error instanceof GatewayHttpError) {
          attempts.push({
            provider: candidate.provider,
            model: candidate.model,
            status: 'HTTP_ERROR',
            httpStatus: error.statusCode,
            durationMs: attemptDuration,
            errorSummary: error.message.slice(0, 180),
          });
        } else {
          attempts.push({
            provider: candidate.provider,
            model: candidate.model,
            status: 'HTTP_ERROR',
            durationMs: attemptDuration,
            errorSummary: error instanceof Error ? error.message.slice(0, 180) : 'Network failure',
          });
        }
      }
    }

    return this.buildLocalFallbackResult(input, startedAt, attempts);
  }

  async embedTexts(input: EmbedTextsInput): Promise<EmbedTextsResult> {
    const startedAt = Date.now();
    const config = this.resolveRuntimeConfig();
    if (
      input.texts.length === 0 ||
      !config.aiEnabled ||
      !config.gatewayBaseUrl ||
      !isUsableSecret(config.geminiApiKey)
    ) {
      return {
        vectors: [],
        modelUsed: 'EMBEDDING_FALLBACK',
        dimensions: DEFAULT_EMBEDDING_DIMENSIONS,
        latencyMs: Date.now() - startedAt,
        gatewayCached: false,
        totalTokens: 0,
        fallbackUsed: true,
      };
    }

    const timeoutMs = input.timeoutMs ?? DEFAULT_EMBEDDING_TIMEOUT_MS;
    const url = `${config.gatewayBaseUrl}/google-ai-studio/v1beta/models/${encodeURIComponent(config.embeddingModel)}:batchEmbedContents`;
    const body = {
      requests: input.texts.map((text) => ({
        model: `models/${config.embeddingModel}`,
        content: { parts: [{ text }] },
      })),
    };

    try {
      const response = await this.fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': config.geminiApiKey,
            'cf-aig-cache-ttl': String(DEFAULT_EMBEDDING_CACHE_TTL_SECONDS),
          },
          body: JSON.stringify(body),
        },
        timeoutMs,
      );

      if (!response.ok) {
        throw new GatewayHttpError(response.status, `Embedding HTTP ${response.status}`);
      }

      const gatewayCached = isCacheHitHeader(response.headers);
      const payload = (await response.json()) as {
        embeddings?: Array<{ values?: number[] }>;
        usageMetadata?: { totalTokenCount?: number };
      };
      const vectors = (payload.embeddings ?? [])
        .map((item) => item.values)
        .filter((vec): vec is number[] => Array.isArray(vec) && vec.length > 0);

      if (vectors.length !== input.texts.length) {
        throw new Error('Cantidad de vectores devueltos no coincide con los textos enviados.');
      }

      return {
        vectors,
        modelUsed: config.embeddingModel,
        dimensions: vectors[0]?.length ?? DEFAULT_EMBEDDING_DIMENSIONS,
        latencyMs: Date.now() - startedAt,
        gatewayCached,
        totalTokens: Number(payload.usageMetadata?.totalTokenCount ?? 0),
        fallbackUsed: false,
      };
    } catch {
      return {
        vectors: [],
        modelUsed: 'EMBEDDING_FALLBACK',
        dimensions: DEFAULT_EMBEDDING_DIMENSIONS,
        latencyMs: Date.now() - startedAt,
        gatewayCached: false,
        totalTokens: 0,
        fallbackUsed: true,
      };
    }
  }

  getMetricsSnapshot(): AiRouterMetricsSnapshot {
    return {
      totalRequests: this.totalRequests,
      cacheHits: this.cacheHits,
      primarySuccesses: this.primarySuccesses,
      secondaryFallbacks: this.secondaryFallbacks,
      localFallbacks: this.localFallbacks,
      avgLatencyMs:
        this.totalRequests > 0 ? Math.round(this.totalLatencyMs / this.totalRequests) : 0,
    };
  }

  private buildLocalFallbackResult<T>(
    input: GenerateStructuredInput<T>,
    startedAt: number,
    attempts: AiRouteAttemptRecord[],
  ): GenerateStructuredResult<T> {
    const data = input.fallbackFactory();
    const latencyMs = Date.now() - startedAt;
    this.recordMetrics(latencyMs, false, false, true);

    return {
      data,
      telemetry: {
        modelUsed: 'AI_FALLBACK',
        providerUsed: 'local-fallback',
        tierUsed: input.tier,
        latencyMs,
        gatewayCached: false,
        totalTokens: 0,
        fallbackUsed: true,
        usedLocalFallback: true,
        attempts,
      },
    };
  }

  private recordMetrics(
    latencyMs: number,
    gatewayCached: boolean,
    usedSecondary: boolean,
    usedLocalFallback: boolean,
  ): void {
    this.totalRequests += 1;
    this.totalLatencyMs += latencyMs;
    if (gatewayCached) {
      this.cacheHits += 1;
    }
    if (usedLocalFallback) {
      this.localFallbacks += 1;
    } else if (usedSecondary) {
      this.secondaryFallbacks += 1;
    } else {
      this.primarySuccesses += 1;
    }
  }

  private async callGeminiGenerateContent<T>(
    gatewayBaseUrl: string,
    apiKey: string,
    candidate: AiRouteCandidate,
    input: GenerateStructuredInput<T>,
    timeoutMs: number,
  ): Promise<ProviderCallResult> {
    const url = `${gatewayBaseUrl}/google-ai-studio/v1beta/models/${encodeURIComponent(candidate.model)}:generateContent`;
    const generationConfig: Record<string, unknown> = {
      responseMimeType: 'application/json',
      temperature: input.temperature ?? 0.2,
      maxOutputTokens: input.maxOutputTokens ?? 1200,
    };
    if (candidate.thinkingBudget !== undefined) {
      generationConfig['thinkingConfig'] = { thinkingBudget: candidate.thinkingBudget };
    }

    const response = await this.fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: input.systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: input.userPrompt }] }],
          generationConfig,
        }),
      },
      timeoutMs,
    );

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new GatewayHttpError(
        response.status,
        `Gemini gateway error ${response.status}: ${errorText}`,
      );
    }

    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { totalTokenCount?: number };
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    return {
      rawText,
      totalTokens: Number(payload.usageMetadata?.totalTokenCount ?? 0),
      gatewayCached: isCacheHitHeader(response.headers),
    };
  }

  private async callGroqChat<T>(
    gatewayBaseUrl: string,
    apiKey: string,
    candidate: AiRouteCandidate,
    input: GenerateStructuredInput<T>,
    timeoutMs: number,
  ): Promise<ProviderCallResult> {
    const url = `${gatewayBaseUrl}/groq/openai/v1/chat/completions`;
    const response = await this.fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: candidate.model,
          response_format: { type: 'json_object' },
          temperature: input.temperature ?? 0.2,
          max_tokens: input.maxOutputTokens ?? 1200,
          messages: [
            { role: 'system', content: input.systemPrompt },
            { role: 'user', content: input.userPrompt },
          ],
        }),
      },
      timeoutMs,
    );

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new GatewayHttpError(
        response.status,
        `Groq gateway error ${response.status}: ${errorText}`,
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { total_tokens?: number };
    };
    const rawText = payload.choices?.[0]?.message?.content ?? '';
    return {
      rawText,
      totalTokens: Number(payload.usage?.total_tokens ?? 0),
      gatewayCached: isCacheHitHeader(response.headers),
    };
  }

  private async fetchWithTimeout(
    url: string,
    init: RequestInit,
    timeoutMs: number,
  ): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new GatewayTimeoutError(timeoutMs);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  private resolveRuntimeConfig(): {
    aiEnabled: boolean;
    gatewayBaseUrl: string | null;
    geminiApiKey?: string;
    groqApiKey?: string;
    reasoningPrimary: string;
    reasoningFallback: string;
    fastPrimary: string;
    fastFallback: string;
    embeddingModel: string;
  } {
    return {
      aiEnabled: parseAiEnabledFlag(this.rawOptions.aiEnabled, process.env['AI_ENABLED']),
      gatewayBaseUrl: resolveCloudflareGatewayBaseUrl({
        gatewayBaseUrl: this.rawOptions.gatewayBaseUrl ?? process.env['AI_GATEWAY_BASE_URL'],
        accountId: this.rawOptions.accountId ?? process.env['CLOUDFLARE_ACCOUNT_ID'],
        gatewaySlug: this.rawOptions.gatewaySlug ?? process.env['CLOUDFLARE_AI_GATEWAY_SLUG'],
      }),
      geminiApiKey: this.rawOptions.geminiApiKey ?? process.env['GEMINI_API_KEY'],
      groqApiKey: this.rawOptions.groqApiKey ?? process.env['GROQ_API_KEY'],
      reasoningPrimary:
        this.rawOptions.reasoningPrimary ??
        process.env['AI_MODEL_REASONING_PRIMARY'] ??
        'gemini-2.5-pro',
      reasoningFallback:
        this.rawOptions.reasoningFallback ??
        process.env['AI_MODEL_REASONING_FALLBACK'] ??
        'gemini-2.5-flash',
      fastPrimary:
        this.rawOptions.fastPrimary ?? process.env['AI_MODEL_FAST_PRIMARY'] ?? 'gemini-2.5-flash',
      fastFallback:
        this.rawOptions.fastFallback ??
        process.env['AI_MODEL_FAST_FALLBACK'] ??
        'llama-3.3-70b-versatile',
      embeddingModel:
        this.rawOptions.embeddingModel ?? process.env['AI_MODEL_EMBEDDING'] ?? 'text-embedding-004',
    };
  }
}
