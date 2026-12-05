import type { AiProviderKind, AiTier } from '../../core/ports/ai-router.port';

export const DEFAULT_REASONING_TIMEOUT_MS = 18_000;
export const DEFAULT_FAST_TIMEOUT_MS = 4_500;
export const DEFAULT_EMBEDDING_TIMEOUT_MS = 3_000;
export const DEFAULT_EMBEDDING_DIMENSIONS = 768;
export const DEFAULT_EMBEDDING_CACHE_TTL_SECONDS = 3600;
export const DEFAULT_REASONING_FALLBACK_THINKING_BUDGET = 1024;

export interface ModelTierConfig {
  reasoningPrimary: string;
  reasoningFallback: string;
  fastPrimary: string;
  fastFallback: string;
}

export interface AiRouteCandidate {
  provider: Exclude<AiProviderKind, 'local-fallback'>;
  model: string;
  thinkingBudget?: number;
}

export interface GatewayUrlOptions {
  gatewayBaseUrl?: string;
  accountId?: string;
  gatewaySlug?: string;
}

function trimTrailingSlashes(raw: string): string {
  return raw.replace(/\/+$/, '');
}

/** Determina el timeout máximo por tier según `05-especificacion-api-e-ia.md`. */
export function resolveDefaultTimeoutForTier(tier: AiTier): number {
  return tier === 'REASONING' ? DEFAULT_REASONING_TIMEOUT_MS : DEFAULT_FAST_TIMEOUT_MS;
}

/** Construye la cadena ordenada `[primario, fallback]` por criticidad (`ADR-003`). */
export function buildTierRouteChain(tier: AiTier, config: ModelTierConfig): AiRouteCandidate[] {
  if (tier === 'REASONING') {
    return [
      {
        provider: 'google-ai-studio',
        model: config.reasoningPrimary,
        thinkingBudget: undefined,
      },
      {
        provider: 'google-ai-studio',
        model: config.reasoningFallback,
        thinkingBudget: DEFAULT_REASONING_FALLBACK_THINKING_BUDGET,
      },
    ];
  }

  return [
    {
      provider: 'google-ai-studio',
      model: config.fastPrimary,
      thinkingBudget: undefined,
    },
    {
      provider: 'groq',
      model: config.fastFallback,
      thinkingBudget: undefined,
    },
  ];
}

/** Resuelve el endpoint base de Cloudflare AI Gateway o una pasarela compatible (LiteLLM/local). */
export function resolveCloudflareGatewayBaseUrl(options: GatewayUrlOptions): string | null {
  const explicit = options.gatewayBaseUrl?.trim();
  if (explicit && explicit.length > 0) {
    return trimTrailingSlashes(explicit);
  }

  const accountId = options.accountId?.trim();
  const gatewaySlug = options.gatewaySlug?.trim();
  if (
    !accountId ||
    !gatewaySlug ||
    accountId.startsWith('replace-with-') ||
    gatewaySlug.startsWith('replace-with-')
  ) {
    return null;
  }

  return `https://gateway.ai.cloudflare.com/v1/${encodeURIComponent(accountId)}/${encodeURIComponent(gatewaySlug)}`;
}

/** Identifica códigos HTTP transitorios elegibles para conmutación inmediata. */
export function isRetryableGatewayStatus(status: number): boolean {
  return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

/** Extrae y parsea un objeto JSON incluso si el modelo envolvió la respuesta en bloques Markdown. */
export function extractJsonObjectFromModelText(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fencedMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const candidate = fencedMatch?.[1]?.trim() ?? trimmed;
  return JSON.parse(candidate) as unknown;
}
