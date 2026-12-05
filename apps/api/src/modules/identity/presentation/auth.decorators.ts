import type { Role } from '@campusmente/contracts';
import { SetMetadata, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { ActiveSessionRecord } from '../../../core/ports/session-store.port';

export const ROLES_METADATA_KEY = 'mc:roles';
export const SKIP_CSRF_METADATA_KEY = 'mc:skip_csrf';
export const RATE_LIMIT_METADATA_KEY = 'mc:rate_limit';
export const CLINICAL_RESOURCE_METADATA_KEY = 'mc:clinical_resource';

export interface RateLimitConfig {
  scope: string;
  limit: number;
  windowSeconds: number;
}

export interface RequestWithAuthSession extends Request {
  authSession?: ActiveSessionRecord;
  rawSessionToken?: string;
}

export const Roles = (...roles: Role[]) => SetMetadata(ROLES_METADATA_KEY, roles);

export const SkipCsrf = () => SetMetadata(SKIP_CSRF_METADATA_KEY, true);

export const RateLimit = (config: RateLimitConfig) => SetMetadata(RATE_LIMIT_METADATA_KEY, config);

export const ClinicalResource = (resourceType: string) =>
  SetMetadata(CLINICAL_RESOURCE_METADATA_KEY, resourceType);

export const CurrentSession = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ActiveSessionRecord => {
    const req = ctx.switchToHttp().getRequest<RequestWithAuthSession>();
    if (!req.authSession) {
      throw new Error('CurrentSession requiere SessionGuard activo.');
    }
    return req.authSession;
  },
);
