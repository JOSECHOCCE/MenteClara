import type {
  AdminCreateUserRequest,
  AdminUpdateUserStatusRequest,
  AdminUserItem,
  AdminUsersListResponse,
} from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { DomainHttpException } from '../../../core/http/domain-http.exception';
import { CRYPTO_PORT, CryptoPort } from '../../../core/ports/crypto.port';
import {
  ActiveSessionRecord,
  SESSION_STORE_PORT,
  SessionStorePort,
} from '../../../core/ports/session-store.port';
import { normalizeEmailAddress } from '../domain/session-ttl.policy';
import { IDENTITY_REPOSITORY_PORT, IdentityRepositoryPort } from './ports/identity-repository.port';

@Injectable()
export class AdminUsersService {
  constructor(
    @Inject(IDENTITY_REPOSITORY_PORT) private readonly repo: IdentityRepositoryPort,
    @Inject(CRYPTO_PORT) private readonly crypto: CryptoPort,
    @Inject(SESSION_STORE_PORT) private readonly sessionStore: SessionStorePort,
  ) {}

  async listUsers(): Promise<AdminUsersListResponse> {
    return {
      users: await this.repo.listUsersForAdmin(),
    };
  }

  async createStaffUser(
    dto: AdminCreateUserRequest,
    actor: ActiveSessionRecord,
    ipAddress: string,
  ): Promise<AdminUserItem> {
    const passwordHash = await this.crypto.hashPassword(dto.password);
    const created = await this.repo.createStaffUser({
      email: normalizeEmailAddress(dto.email),
      passwordHash,
      role: dto.role,
      displayAlias: dto.displayAlias,
    });

    await this.repo.appendAuditLog({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: 'ADMIN_STAFF_CREATED',
      resourceType: 'User',
      resourceId: created.id,
      outcome: 'SUCCESS',
      ipHash: this.crypto.hmacSha256(ipAddress, 'ip'),
      metadata: { targetRole: created.role },
    });

    return {
      id: created.id,
      email: created.email,
      role: created.role,
      displayAlias: created.displayAlias,
      schoolId: created.schoolId,
      schoolName: null,
      academicCycle: null,
      status: created.status,
      lastLoginAt: created.lastLoginAt,
      createdAt: created.createdAt,
    };
  }

  async updateUserStatus(
    targetUserId: string,
    dto: AdminUpdateUserStatusRequest,
    actor: ActiveSessionRecord,
    ipAddress: string,
  ): Promise<AdminUserItem> {
    const updated = await this.repo.updateUserStatus(targetUserId, dto.status);
    if (!updated) {
      throw new DomainHttpException(
        404,
        'VALIDATION_ERROR',
        'Usuario no encontrado para actualizar estado.',
      );
    }

    if (dto.status === 'SUSPENDED') {
      await Promise.all([
        this.sessionStore.deleteAllUserSessions(targetUserId),
        this.repo.revokeAllDbSessionsForUser(targetUserId),
      ]);
    }

    await this.repo.appendAuditLog({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: 'ADMIN_USER_STATUS_UPDATED',
      resourceType: 'User',
      resourceId: targetUserId,
      outcome: 'SUCCESS',
      ipHash: this.crypto.hmacSha256(ipAddress, 'ip'),
      metadata: { newStatus: dto.status },
    });

    return updated;
  }
}
