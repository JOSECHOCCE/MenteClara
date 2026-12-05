import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { DomainHttpException } from '../../../../core/http/domain-http.exception';
import { CRYPTO_PORT, CryptoPort } from '../../../../core/ports/crypto.port';
import { SESSION_STORE_PORT, SessionStorePort } from '../../../../core/ports/session-store.port';
import { SESSION_COOKIE_NAME, resolveSessionTtlSeconds } from '../../domain/session-ttl.policy';
import type { RequestWithAuthSession } from '../auth.decorators';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(CRYPTO_PORT) private readonly crypto: CryptoPort,
    @Inject(SESSION_STORE_PORT) private readonly sessionStore: SessionStorePort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RequestWithAuthSession>();
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;

    if (!rawToken || typeof rawToken !== 'string' || rawToken.trim().length < 16) {
      throw new DomainHttpException(401, 'UNAUTHENTICATED', 'Sesión requerida.');
    }

    const sessionId = this.crypto.sha256Hex(rawToken);
    const session = await this.sessionStore.getSession(sessionId);

    if (!session || session.status !== 'ACTIVE' || Date.parse(session.expiresAt) <= Date.now()) {
      throw new DomainHttpException(
        401,
        'UNAUTHENTICATED',
        'Sesión inválida, expirada o revocada.',
      );
    }

    const ttlSeconds = resolveSessionTtlSeconds(session.role);
    const slidingExpiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
    await this.sessionStore.touchSession(sessionId, session.userId, ttlSeconds, slidingExpiresAt);

    req.authSession = { ...session, expiresAt: slidingExpiresAt };
    req.rawSessionToken = rawToken;
    return true;
  }
}
