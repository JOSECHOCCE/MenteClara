import { describe, expect, it } from 'vitest';
import {
  CONTEXT_PASS_TTL_DAYS,
  SHORT_CODE_ALPHABET,
  computeContextPassExpiry,
  generateOpaqueQrToken,
  generateUnambiguousShortCode,
  normalizeShortCode,
} from './context-pass-token.helper';

describe('MC-DOM-003 ContextPass Cryptographic Token & ShortCode Helper', () => {
  it('genera tokens QR opacos de 256 bits base64url sin datos clínicos y con unicidad criptográfica', () => {
    const tokens = new Set<string>();
    for (let i = 0; i < 50; i += 1) {
      const token = generateOpaqueQrToken();
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      tokens.add(token);
    }
    expect(tokens.size).toBe(50);
  });

  it('genera códigos cortos de 6 caracteres sin caracteres ambiguos (0, O, 1, I, L)', () => {
    expect(SHORT_CODE_ALPHABET).not.toMatch(/[0O1IL]/);
    for (let i = 0; i < 100; i += 1) {
      const code = generateUnambiguousShortCode();
      expect(code).toHaveLength(6);
      expect(code).not.toMatch(/[0O1IL]/);
      for (const ch of code) {
        expect(SHORT_CODE_ALPHABET).toContain(ch);
      }
    }
  });

  it('normaliza códigos cortos con guiones/espacios y calcula expiración exacta de 7 días', () => {
    expect(normalizeShortCode(' ab-3k 9z ')).toBe('AB3K9Z');
    const issuedAt = new Date('2026-12-05T12:00:00.000Z');
    const expiresAt = computeContextPassExpiry(issuedAt);
    expect(CONTEXT_PASS_TTL_DAYS).toBe(7);
    expect(expiresAt.toISOString()).toBe('2026-12-12T12:00:00.000Z');
  });
});
