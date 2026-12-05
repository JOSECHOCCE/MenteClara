import { describe, expect, it } from 'vitest';
import { redactPiiString, redactPiiValue } from './pii-redactor';
import { RedactedAppLogger } from './redacted-logger.service';

describe('MC-IDN-004 PII Redactor & RedactedAppLogger', () => {
  it('redacts sensitive object keys and inline emails/tokens/cookies safely', () => {
    const payload = {
      userId: 'usr-123',
      email: 'estudiante@unsch.edu.pe',
      password: 'SecretPassword#2026',
      ipAddress: '190.42.10.12',
      nested: {
        csrfToken: 'raw-csrf-secret',
        freeText: 'Relato clínico privado del estudiante',
        okField: 'preserved-non-pii',
      },
      headers: ['Bearer eyJhbGciOi.secret.token', 'mc_session=abc123; Path=/'],
    };

    const sanitized = redactPiiValue(payload) as Record<string, unknown>;
    expect(sanitized['userId']).toBe('usr-123');
    expect(sanitized['email']).toBe('[REDACTED]');
    expect(sanitized['password']).toBe('[REDACTED]');
    expect(sanitized['ipAddress']).toBe('[REDACTED]');
    expect(sanitized['nested']).toEqual({
      csrfToken: '[REDACTED]',
      freeText: '[REDACTED]',
      okField: 'preserved-non-pii',
    });

    const sanitizedHeaders = sanitized['headers'] as string[];
    expect(sanitizedHeaders[0]).not.toContain('eyJhbGciOi');
    expect(sanitizedHeaders[1]).not.toContain('abc123');
    expect(redactPiiString('Contacto: alumno.test@unsch.edu.pe')).toBe(
      'Contacto: [REDACTED_EMAIL]',
    );
  });

  it('handles circular references without infinite recursion and writes redacted JSON logs', () => {
    const circular: Record<string, unknown> = { ok: true, token: 'hidden' };
    circular['self'] = circular;

    const redactedCircular = redactPiiValue(circular) as Record<string, unknown>;
    expect(redactedCircular['token']).toBe('[REDACTED]');
    expect(redactedCircular['self']).toBe('[Circular]');

    const writtenLines: string[] = [];
    const logger = new RedactedAppLogger((line) => writtenLines.push(line));
    logger.warn('Acceso denegado para usuario@unsch.edu.pe', 'ClinicalPrivacyGuard');
    logger.error(
      { passwordHash: '$argon2id$secret', action: 'DENY' },
      'trace-stack',
      'AuthContext',
    );

    expect(writtenLines).toHaveLength(2);
    expect(writtenLines[0]).not.toContain('usuario@unsch.edu.pe');
    expect(writtenLines[0]).toContain('[REDACTED_EMAIL]');
    expect(writtenLines[1]).not.toContain('$argon2id$secret');
    expect(writtenLines[1]).toContain('[REDACTED]');
  });
});
