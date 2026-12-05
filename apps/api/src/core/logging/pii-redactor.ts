const SENSITIVE_KEY_PATTERN =
  /^(password|passwd|passwordhash|token|rawtoken|csrftoken|csrfsecret|csrf|secret|authorization|cookie|set-cookie|email|ip|ipaddress|rawip|freetext|narrative|psychologistbrief|clinicalsnapshot|displayalias|phone)$/i;

const EMAIL_INLINE_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const BEARER_INLINE_PATTERN = /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi;
const SESSION_COOKIE_PATTERN = /\b(mc_session|mc_csrf_sid)=[^;\s]+/gi;

/** Enmascara correos electrónicos, tokens Bearer y cookies opacas dentro de texto libre. */
export function redactPiiString(input: string): string {
  return input
    .replace(EMAIL_INLINE_PATTERN, '[REDACTED_EMAIL]')
    .replace(BEARER_INLINE_PATTERN, 'Bearer [REDACTED]')
    .replace(SESSION_COOKIE_PATTERN, '$1=[REDACTED]');
}

/** Sanitiza recursivamente objetos, arreglos y strings para evitar fuga de PII/secretos en logs. */
export function redactPiiValue(value: unknown, seen = new WeakSet<object>()): unknown {
  if (typeof value === 'string') {
    return redactPiiString(value);
  }
  if (
    value === null ||
    value === undefined ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactPiiString(value.message),
    };
  }
  if (typeof value !== 'object') {
    return String(value);
  }

  if (seen.has(value)) {
    return '[Circular]';
  }
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => redactPiiValue(item, seen));
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, entryValue] of Object.entries(value)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      sanitized[key] = '[REDACTED]';
    } else {
      sanitized[key] = redactPiiValue(entryValue, seen);
    }
  }
  return sanitized;
}
