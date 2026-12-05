import { describe, expect, it } from 'vitest';
import {
  LOGIN_MAX_FAILURES,
  LOGIN_WINDOW_SECONDS,
  normalizeEmailAddress,
  resolveSessionTtlSeconds,
} from './session-ttl.policy';

describe('MC-IDN-001 session-ttl.policy (pure domain)', () => {
  it('assigns 7 days TTL to STUDENT and 12 hours to PSYCHOLOGIST/ADMIN', () => {
    expect(resolveSessionTtlSeconds('STUDENT')).toBe(7 * 24 * 60 * 60);
    expect(resolveSessionTtlSeconds('PSYCHOLOGIST')).toBe(12 * 60 * 60);
    expect(resolveSessionTtlSeconds('ADMIN')).toBe(12 * 60 * 60);
  });

  it('normalizes institutional email addresses cleanly and enforces login lockout policy constants', () => {
    expect(normalizeEmailAddress('  Jose.UNSCH@Example.COM \n')).toBe('jose.unsch@example.com');
    expect(LOGIN_MAX_FAILURES).toBe(5);
    expect(LOGIN_WINDOW_SECONDS).toBe(15 * 60);
  });
});
