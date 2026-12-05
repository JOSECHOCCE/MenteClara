import { randomBytes, randomInt } from 'node:crypto';

/** Vigencia estricta máxima de un Pase Discreto de Contexto (`RF-PAS-01 CA-02`). */
export const CONTEXT_PASS_TTL_DAYS = 7;

/**
 * Alfabeto alfanumérico sin caracteres visualmente ambiguos (`0`, `O`, `1`, `I`, `L` excluidos).
 * 31 símbolos equiprobables -> `31^6 = 887,503,681` combinaciones.
 */
export const SHORT_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const SHORT_CODE_LENGTH = 6;
const QR_TOKEN_BYTES = 32; // 256 bits de entropía CSPRNG

/** Genera un token QR opaco de 256 bits en `base64url` sin datos personales ni clínicos (`RN-07`). */
export function generateOpaqueQrToken(): string {
  return randomBytes(QR_TOKEN_BYTES).toString('base64url');
}

/** Genera un código corto de 6 caracteres sin sesgo de módulo usando `crypto.randomInt`. */
export function generateUnambiguousShortCode(): string {
  let code = '';
  for (let i = 0; i < SHORT_CODE_LENGTH; i += 1) {
    code += SHORT_CODE_ALPHABET[randomInt(0, SHORT_CODE_ALPHABET.length)];
  }
  return code;
}

/** Normaliza un código corto ingresado manualmente (elimina espacios/guiones y pasa a mayúsculas). */
export function normalizeShortCode(raw: string): string {
  return raw.replace(/[\s-]+/g, '').toUpperCase();
}

/** Calcula la fecha de expiración exacta de `7 días` a partir del instante de emisión. */
export function computeContextPassExpiry(issuedAt: Date): Date {
  return new Date(issuedAt.getTime() + CONTEXT_PASS_TTL_DAYS * 24 * 60 * 60 * 1000);
}
