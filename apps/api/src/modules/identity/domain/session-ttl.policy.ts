import type { Role } from '@campusmente/contracts';

export const STUDENT_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 días (`RF-IDN-02`)
export const STAFF_SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 horas (`PSYCHOLOGIST` y `ADMIN`)
export const PRE_LOGIN_CSRF_TTL_SECONDS = 60 * 60; // 1 hora para formularios públicos
export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_SECONDS = 15 * 60; // 15 minutos (`RF-IDN-02 CA-01`)

export const SESSION_COOKIE_NAME = 'mc_session';
export const PRE_CSRF_COOKIE_NAME = 'mc_csrf_sid';
export const CSRF_HEADER_NAME = 'x-csrf-token';

/** Resuelve el TTL deslizante de sesión en Redis según rol institucional. */
export function resolveSessionTtlSeconds(role: Role): number {
  return role === 'STUDENT' ? STUDENT_SESSION_TTL_SECONDS : STAFF_SESSION_TTL_SECONDS;
}

/** Normaliza el correo electrónico aplicando trim y minúsculas (`ux_users_email`). */
export function normalizeEmailAddress(rawEmail: string): string {
  return rawEmail.trim().toLowerCase();
}
