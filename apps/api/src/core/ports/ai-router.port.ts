/** Token hexagonal para el enrutador de IA compuesta sobre pasarela agnóstica (`RNF-PORT-01`). */
export const AI_ROUTER_PORT = Symbol('AI_ROUTER_PORT');

export type AiTier = 'REASONING' | 'FAST';

export type AiProviderKind = 'google-ai-studio' | 'groq' | 'local-fallback';

export type AiAttemptStatus = 'OK' | 'HTTP_ERROR' | 'TIMEOUT' | 'SCHEMA_ERROR' | 'SKIPPED';

export interface AiRouteAttemptRecord {
  provider: AiProviderKind;
  model: string;
  status: AiAttemptStatus;
  httpStatus?: number;
  durationMs: number;
  errorSummary?: string;
}

export interface AiTelemetry {
  modelUsed: string;
  providerUsed: AiProviderKind;
  tierUsed: AiTier;
  latencyMs: number;
  gatewayCached: boolean;
  totalTokens: number;
  fallbackUsed: boolean;
  usedLocalFallback: boolean;
  attempts: AiRouteAttemptRecord[];
}

export interface StructuredOutputParser<T> {
  parse(input: unknown): T;
}

export interface GenerateStructuredInput<T> {
  tier: AiTier;
  systemPrompt: string;
  userPrompt: string;
  schema: StructuredOutputParser<T>;
  fallbackFactory: () => T;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
}

export interface GenerateStructuredResult<T> {
  data: T;
  telemetry: AiTelemetry;
}

export interface EmbedTextsInput {
  texts: string[];
  timeoutMs?: number;
}

export interface EmbedTextsResult {
  vectors: number[][];
  modelUsed: string;
  dimensions: number;
  latencyMs: number;
  gatewayCached: boolean;
  totalTokens: number;
  fallbackUsed: boolean;
}

export interface AiRouterMetricsSnapshot {
  totalRequests: number;
  cacheHits: number;
  primarySuccesses: number;
  secondaryFallbacks: number;
  localFallbacks: number;
  avgLatencyMs: number;
}

/**
 * Puerto hexagonal agnóstico para generación JSON estructurada y embeddings vectoriales.
 * Desacopla dominio y aplicación de Cloudflare AI Gateway, Gemini, Groq, Bedrock o LiteLLM.
 */
export interface AiRouterPort {
  generateStructured<T>(input: GenerateStructuredInput<T>): Promise<GenerateStructuredResult<T>>;
  embedTexts(input: EmbedTextsInput): Promise<EmbedTextsResult>;
  getMetricsSnapshot(): AiRouterMetricsSnapshot;
}
