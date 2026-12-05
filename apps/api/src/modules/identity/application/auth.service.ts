import { randomBytes } from 'node:crypto';
import type {
  AuthSessionResponse,
  AuthenticatedUser,
  LoginRequest,
  RegisterStudentRequest,
} from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { DomainHttpException } from '../../../core/http/domain-http.exception';
import { CRYPTO_PORT, CryptoPort } from '../../../core/ports/crypto.port';
import { RATE_LIMITER_PORT, RateLimiterPort } from '../../../core/ports/rate-limiter.port';
import {
  ActiveSessionRecord,
  SESSION_STORE_PORT,
  SessionStorePort,
} from '../../../core/ports/session-store.port';
import {
  LOGIN_MAX_FAILURES,
  LOGIN_WINDOW_SECONDS,
  PRE_LOGIN_CSRF_TTL_SECONDS,
  normalizeEmailAddress,
  resolveSessionTtlSeconds,
} from '../domain/session-ttl.policy';
import {
  IDENTITY_REPOSITORY_PORT,
  IdentityRepositoryPort,
  StoredIdentityUser,
} from './ports/identity-repository.port';

export interface RequestClientContext {
  ipAddress: string;
  userAgent?: string;
}

export interface IssuedAuthSession {
  rawSessionToken: string;
  ttlSeconds: number;
  response: AuthSessionResponse;
}

export interface IssuedCsrfResult {
  csrfToken: string;
  preLoginCookieId?: string;
}

const IP_LOGIN_SPRAY_LIMIT = 20;

function toAuthenticatedUser(
  user: StoredIdentityUser,
  hasActiveConsent: boolean,
): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    displayAlias: user.displayAlias,
    schoolId: user.schoolId,
    academicCycle: user.academicCycle,
    school: user.school,
    status: user.status,
    hasActiveConsent,
  };
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(IDENTITY_REPOSITORY_PORT) private readonly repo: IdentityRepositoryPort,
    @Inject(CRYPTO_PORT) private readonly crypto: CryptoPort,
    @Inject(SESSION_STORE_PORT) private readonly sessionStore: SessionStorePort,
    @Inject(RATE_LIMITER_PORT) private readonly rateLimiter: RateLimiterPort,
  ) {}

  async issueCsrfToken(rawSessionToken?: string): Promise<IssuedCsrfResult> {
    const csrfToken = randomBytes(32).toString('base64url');
    const csrfHash = this.crypto.sha256Hex(csrfToken);

    if (rawSessionToken && rawSessionToken.trim().length >= 16) {
      const sessionId = this.crypto.sha256Hex(rawSessionToken);
      const session = await this.sessionStore.getSession(sessionId);
      if (session && session.status === 'ACTIVE') {
        await this.sessionStore.updateSessionCsrf(sessionId, csrfHash);
        return { csrfToken };
      }
    }

    const preLoginCookieId = randomBytes(24).toString('base64url');
    await this.sessionStore.storePreLoginCsrf(
      this.crypto.sha256Hex(preLoginCookieId),
      csrfHash,
      PRE_LOGIN_CSRF_TTL_SECONDS,
    );
    return { csrfToken, preLoginCookieId };
  }

  async registerStudent(
    dto: RegisterStudentRequest,
    client: RequestClientContext,
  ): Promise<IssuedAuthSession> {
    const normalizedEmail = normalizeEmailAddress(dto.email);
    const school = await this.repo.findActiveSchoolById(dto.schoolId);
    if (!school) {
      throw new DomainHttpException(
        400,
        'VALIDATION_ERROR',
        'La escuela profesional UNSCH seleccionada no existe o está inactiva.',
      );
    }

    const passwordHash = await this.crypto.hashPassword(dto.password);
    const createdUser = await this.repo.createStudentUser({
      email: normalizedEmail,
      passwordHash,
      displayAlias: dto.displayAlias,
      schoolId: dto.schoolId,
      academicCycle: dto.academicCycle,
    });

    const issued = await this.openSession(createdUser, false, client);
    await this.repo.appendAuditLog({
      actorUserId: createdUser.id,
      actorRole: createdUser.role,
      action: 'AUTH_STUDENT_REGISTERED',
      resourceType: 'User',
      resourceId: createdUser.id,
      outcome: 'SUCCESS',
      ipHash: this.crypto.hmacSha256(client.ipAddress, 'ip'),
      metadata: { schoolCode: school.code },
    });

    return issued;
  }

  async login(dto: LoginRequest, client: RequestClientContext): Promise<IssuedAuthSession> {
    const normalizedEmail = normalizeEmailAddress(dto.email);
    const ipHash = this.crypto.hmacSha256(client.ipAddress, 'ip');

    const [accountGate, ipGate] = await Promise.all([
      this.rateLimiter.getRemaining(
        'login_fail',
        normalizedEmail,
        LOGIN_MAX_FAILURES,
        LOGIN_WINDOW_SECONDS,
      ),
      this.rateLimiter.getRemaining(
        'login_fail_ip',
        ipHash,
        IP_LOGIN_SPRAY_LIMIT,
        LOGIN_WINDOW_SECONDS,
      ),
    ]);

    if (!accountGate.allowed || !ipGate.allowed) {
      const retryAfter = Math.max(accountGate.retryAfterSeconds, ipGate.retryAfterSeconds, 1);
      throw new DomainHttpException(
        429,
        'RATE_LIMIT_EXCEEDED',
        'Demasiados intentos de inicio de sesión fallidos. Espera antes de reintentar.',
        retryAfter,
      );
    }

    const user = await this.repo.findUserByEmail(normalizedEmail);
    const passwordMatches = user
      ? await this.crypto.verifyPassword(dto.password, user.passwordHash)
      : false;

    if (!user || !passwordMatches) {
      await Promise.all([
        this.rateLimiter.consume(
          'login_fail',
          normalizedEmail,
          LOGIN_MAX_FAILURES,
          LOGIN_WINDOW_SECONDS,
        ),
        this.rateLimiter.consume(
          'login_fail_ip',
          ipHash,
          IP_LOGIN_SPRAY_LIMIT,
          LOGIN_WINDOW_SECONDS,
        ),
      ]);
      await this.repo.appendAuditLog({
        actorUserId: user?.id ?? null,
        actorRole: user?.role ?? null,
        action: 'AUTH_LOGIN_FAILED',
        resourceType: 'Session',
        outcome: 'DENIED',
        ipHash,
      });
      throw new DomainHttpException(401, 'UNAUTHENTICATED', 'Credenciales inválidas.');
    }

    if (user.status !== 'ACTIVE') {
      await this.repo.appendAuditLog({
        actorUserId: user.id,
        actorRole: user.role,
        action: 'AUTH_LOGIN_SUSPENDED_BLOCKED',
        resourceType: 'User',
        resourceId: user.id,
        outcome: 'DENIED',
        ipHash,
      });
      throw new DomainHttpException(
        401,
        'UNAUTHENTICATED',
        'Tu cuenta institucional se encuentra suspendida.',
      );
    }

    await Promise.all([
      this.rateLimiter.reset('login_fail', normalizedEmail),
      this.repo.touchUserLastLogin(user.id),
    ]);

    const hasConsent = await this.repo.hasActiveConsent(user.id);
    const issued = await this.openSession(user, hasConsent, client);

    await this.repo.appendAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'AUTH_LOGIN_SUCCESS',
      resourceType: 'Session',
      resourceId: user.id,
      outcome: 'SUCCESS',
      ipHash,
    });

    return issued;
  }

  async logout(session: ActiveSessionRecord): Promise<void> {
    await Promise.all([
      this.sessionStore.deleteSession(session.sessionId, session.userId),
      this.repo.revokeDbSessionByTokenHash(session.sessionId),
    ]);
  }

  async logoutAll(session: ActiveSessionRecord, client: RequestClientContext): Promise<number> {
    const [revokedCount] = await Promise.all([
      this.sessionStore.deleteAllUserSessions(session.userId),
      this.repo.revokeAllDbSessionsForUser(session.userId),
    ]);

    await this.repo.appendAuditLog({
      actorUserId: session.userId,
      actorRole: session.role,
      action: 'AUTH_LOGOUT_ALL',
      resourceType: 'Session',
      resourceId: session.userId,
      outcome: 'SUCCESS',
      ipHash: this.crypto.hmacSha256(client.ipAddress, 'ip'),
      metadata: { revokedSessions: revokedCount },
    });

    return revokedCount;
  }

  async getMe(session: ActiveSessionRecord): Promise<AuthenticatedUser> {
    const user = await this.repo.findUserById(session.userId);
    if (!user || user.status !== 'ACTIVE') {
      throw new DomainHttpException(401, 'UNAUTHENTICATED', 'Cuenta inexistente o suspendida.');
    }
    const hasConsent = await this.repo.hasActiveConsent(user.id);
    return toAuthenticatedUser(user, hasConsent);
  }

  private async openSession(
    user: StoredIdentityUser,
    hasActiveConsent: boolean,
    client: RequestClientContext,
  ): Promise<IssuedAuthSession> {
    const rawSessionToken = randomBytes(32).toString('base64url');
    const sessionId = this.crypto.sha256Hex(rawSessionToken);
    const csrfToken = randomBytes(32).toString('base64url');
    const csrfHash = this.crypto.sha256Hex(csrfToken);
    const ttlSeconds = resolveSessionTtlSeconds(user.role);
    const expiresAtDate = new Date(Date.now() + ttlSeconds * 1000);
    const expiresAtIso = expiresAtDate.toISOString();

    await Promise.all([
      this.sessionStore.createSession(
        {
          sessionId,
          userId: user.id,
          role: user.role,
          schoolId: user.schoolId,
          status: user.status,
          csrfHash,
          expiresAt: expiresAtIso,
        },
        ttlSeconds,
      ),
      this.repo.createDbSession({
        userId: user.id,
        tokenHash: sessionId,
        csrfSecretHash: csrfHash,
        ipHash: this.crypto.hmacSha256(client.ipAddress, 'ip'),
        userAgent: client.userAgent,
        expiresAt: expiresAtDate,
      }),
    ]);

    return {
      rawSessionToken,
      ttlSeconds,
      response: {
        user: toAuthenticatedUser(user, hasActiveConsent),
        csrfToken,
        expiresAt: expiresAtIso,
      },
    };
  }
}
