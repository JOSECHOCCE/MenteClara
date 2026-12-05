import type { Role, UserStatus } from '@campusmente/contracts';

/** Token de inyección hexagonal para almacenamiento distribuido de sesiones y CSRF. */
export const SESSION_STORE_PORT = Symbol('SESSION_STORE_PORT');

export interface ActiveSessionRecord {
  sessionId: string;
  userId: string;
  role: Role;
  schoolId: string | null;
  status: UserStatus;
  csrfHash: string;
  expiresAt: string;
}

/**
 * Puerto hexagonal agnóstico para sesiones opacas (`mc:sess:{id}`, `mc:user_sess:{userId}`)
 * y tokens anti-CSRF sincronizados.
 */
export interface SessionStorePort {
  createSession(record: ActiveSessionRecord, ttlSeconds: number): Promise<void>;
  getSession(sessionId: string): Promise<ActiveSessionRecord | null>;
  touchSession(
    sessionId: string,
    userId: string,
    ttlSeconds: number,
    newExpiresAtIso: string,
  ): Promise<void>;
  updateSessionCsrf(sessionId: string, newCsrfHash: string): Promise<void>;
  deleteSession(sessionId: string, userId: string): Promise<void>;
  deleteAllUserSessions(userId: string): Promise<number>;
  storePreLoginCsrf(tokenIdHash: string, csrfSecretHash: string, ttlSeconds: number): Promise<void>;
  verifyPreLoginCsrf(tokenIdHash: string, csrfSecretHash: string): Promise<boolean>;
}
