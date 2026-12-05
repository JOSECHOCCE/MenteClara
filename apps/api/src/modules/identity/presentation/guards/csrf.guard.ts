import { timingSafeEqual } from 'node:crypto';
import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { DomainHttpException } from '../../../../core/http/domain-http.exception';
import { CRYPTO_PORT, CryptoPort } from '../../../../core/ports/crypto.port';
import { SESSION_STORE_PORT, SessionStorePort } from '../../../../core/ports/session-store.port';
import {
  CSRF_HEADER_NAME,
  PRE_CSRF_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from '../../domain/session-ttl.policy';
import { SKIP_CSRF_METADATA_KEY } from '../auth.decorators';

const SAFE_HTTP_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(CRYPTO_PORT) private readonly crypto: CryptoPort,
    @Inject(SESSION_STORE_PORT) private readonly sessionStore: SessionStorePort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_HTTP_METHODS.has(req.method.toUpperCase())) {
      return true;
    }

    const skipCsrf = this.reflector.getAllAndOverride<boolean>(SKIP_CSRF_METADATA_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skipCsrf) {
      return true;
    }

    const rawHeader = req.headers[CSRF_HEADER_NAME];
    const headerToken = typeof rawHeader === 'string' ? rawHeader.trim() : '';
    if (!headerToken) {
      throw new DomainHttpException(
        403,
        'CSRF_INVALID',
        'Falta la cabecera obligatoria X-CSRF-Token.',
      );
    }

    const headerHash = this.crypto.sha256Hex(headerToken);
    const rawSessionToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;

    if (rawSessionToken && rawSessionToken.trim().length > 0) {
      const sessionId = this.crypto.sha256Hex(rawSessionToken);
      const session = await this.sessionStore.getSession(sessionId);
      if (session && session.status === 'ACTIVE' && Date.parse(session.expiresAt) > Date.now()) {
        const expectedBuf = Buffer.from(session.csrfHash.toLowerCase(), 'hex');
        const actualBuf = Buffer.from(headerHash.toLowerCase(), 'hex');
        const valid =
          expectedBuf.byteLength === actualBuf.byteLength &&
          timingSafeEqual(expectedBuf, actualBuf);
        if (!valid) {
          throw new DomainHttpException(403, 'CSRF_INVALID', 'Token CSRF inválido.');
        }
        return true;
      }
    }

    const preCsrfId = req.cookies?.[PRE_CSRF_COOKIE_NAME] as string | undefined;
    if (!preCsrfId || typeof preCsrfId !== 'string') {
      throw new DomainHttpException(
        403,
        'CSRF_INVALID',
        'Cookie pre-sesión CSRF faltante o expirada.',
      );
    }

    const validPreCsrf = await this.sessionStore.verifyPreLoginCsrf(
      this.crypto.sha256Hex(preCsrfId),
      headerHash,
    );
    if (!validPreCsrf) {
      throw new DomainHttpException(403, 'CSRF_INVALID', 'Token CSRF inválido o expirado.');
    }

    return true;
  }
}
