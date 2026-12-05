import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EMBEDDING_TIMEOUT_MS,
  DEFAULT_FAST_TIMEOUT_MS,
  DEFAULT_REASONING_TIMEOUT_MS,
  buildTierRouteChain,
  extractJsonObjectFromModelText,
  isRetryableGatewayStatus,
  resolveCloudflareGatewayBaseUrl,
} from './model-router.policy';

describe('MC-AI-001 ModelRouter Policy (pure routing & parsing rules)', () => {
  it('builds distinct REASONING (18s) and FAST (4.5s) primary/fallback chains matching ADR-003', () => {
    expect(DEFAULT_REASONING_TIMEOUT_MS).toBe(18_000);
    expect(DEFAULT_FAST_TIMEOUT_MS).toBe(4_500);
    expect(DEFAULT_EMBEDDING_TIMEOUT_MS).toBe(3_000);

    const reasoningChain = buildTierRouteChain('REASONING', {
      reasoningPrimary: 'gemini-2.5-pro',
      reasoningFallback: 'gemini-2.5-flash',
      fastPrimary: 'gemini-2.5-flash',
      fastFallback: 'llama-3.3-70b-versatile',
    });
    expect(reasoningChain).toEqual([
      { provider: 'google-ai-studio', model: 'gemini-2.5-pro', thinkingBudget: undefined },
      { provider: 'google-ai-studio', model: 'gemini-2.5-flash', thinkingBudget: 1024 },
    ]);

    const fastChain = buildTierRouteChain('FAST', {
      reasoningPrimary: 'gemini-2.5-pro',
      reasoningFallback: 'gemini-2.5-flash',
      fastPrimary: 'gemini-2.5-flash',
      fastFallback: 'llama-3.3-70b-versatile',
    });
    expect(fastChain).toEqual([
      { provider: 'google-ai-studio', model: 'gemini-2.5-flash', thinkingBudget: undefined },
      { provider: 'groq', model: 'llama-3.3-70b-versatile', thinkingBudget: undefined },
    ]);
  });

  it('resolves Cloudflare AI Gateway base URL, retryable statuses, and fenced JSON outputs', () => {
    expect(
      resolveCloudflareGatewayBaseUrl({
        accountId: 'acc-123',
        gatewaySlug: 'menteclara-ai-gw',
      }),
    ).toBe('https://gateway.ai.cloudflare.com/v1/acc-123/menteclara-ai-gw');

    expect(
      resolveCloudflareGatewayBaseUrl({
        gatewayBaseUrl: 'http://127.0.0.1:4555/v1/test/gw///',
        accountId: 'ignored',
        gatewaySlug: 'ignored',
      }),
    ).toBe('http://127.0.0.1:4555/v1/test/gw');

    expect(isRetryableGatewayStatus(429)).toBe(true);
    expect(isRetryableGatewayStatus(503)).toBe(true);
    expect(isRetryableGatewayStatus(408)).toBe(true);
    expect(isRetryableGatewayStatus(400)).toBe(false);

    expect(
      extractJsonObjectFromModelText('```json\n{"headline":"Orientación segura","score":2}\n```'),
    ).toEqual({
      headline: 'Orientación segura',
      score: 2,
    });
  });
});
