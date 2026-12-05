import { ACTIVE_CONSENT_VERSION, type ConsentRecord } from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { AuditOutcome, CalmToolType, ContextPassStatus, type Consent } from '@prisma/client';
import {
  AcceptConsentPersistenceInput,
  ConsentRepositoryPort,
  RecordBreathingSessionPersistenceInput,
  RecordedBreathingSession,
  RevokeConsentPersistenceOutcome,
} from '../../modules/identity/application/ports/consent-repository.port';
import { PrismaService } from '../database/prisma.service';

function mapConsentRecord(row: Consent): ConsentRecord {
  return {
    id: row.id,
    version: row.version,
    acceptedScreening: row.acceptedScreening,
    acceptedAiProcessing: row.acceptedAiProcessing,
    acceptedAnonymizedStats: row.acceptedAnonymizedStats,
    acceptedAt: row.acceptedAt.toISOString(),
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
  };
}

@Injectable()
export class PrismaConsentRepository implements ConsentRepositoryPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async findLatestConsentForUser(userId: string): Promise<ConsentRecord | null> {
    const activeCurrent = await this.prisma.consent.findFirst({
      where: {
        userId,
        version: ACTIVE_CONSENT_VERSION,
        acceptedScreening: true,
        acceptedAiProcessing: true,
        revokedAt: null,
      },
      orderBy: { acceptedAt: 'desc' },
    });
    if (activeCurrent) {
      return mapConsentRecord(activeCurrent);
    }

    const latest = await this.prisma.consent.findFirst({
      where: { userId },
      orderBy: { acceptedAt: 'desc' },
    });
    return latest ? mapConsentRecord(latest) : null;
  }

  async hasActiveConsent(userId: string, activeVersion: string): Promise<boolean> {
    const row = await this.prisma.consent.findFirst({
      where: {
        userId,
        version: activeVersion,
        acceptedScreening: true,
        acceptedAiProcessing: true,
        revokedAt: null,
      },
      select: { id: true },
    });
    return row !== null;
  }

  async acceptConsent(input: AcceptConsentPersistenceInput): Promise<ConsentRecord> {
    return this.prisma.$transaction(async (tx) => {
      const now = new Date();
      await tx.consent.updateMany({
        where: { userId: input.userId, revokedAt: null },
        data: { revokedAt: now },
      });

      const created = await tx.consent.create({
        data: {
          userId: input.userId,
          version: input.version,
          acceptedScreening: input.acceptedScreening,
          acceptedAiProcessing: input.acceptedAiProcessing,
          acceptedAnonymizedStats: input.acceptedAnonymizedStats,
          ipHash: input.ipHash,
          acceptedAt: now,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: input.userId,
          actorRole: 'STUDENT',
          action: 'CONSENT_ACCEPTED',
          resourceType: 'CONSENT',
          resourceId: created.id,
          outcome: AuditOutcome.SUCCESS,
          ipHash: input.ipHash,
          metadata: {
            version: input.version,
            acceptedAnonymizedStats: input.acceptedAnonymizedStats,
          },
        },
      });

      return mapConsentRecord(created);
    });
  }

  async revokeConsentAndPasses(
    userId: string,
    ipHash: string,
  ): Promise<RevokeConsentPersistenceOutcome> {
    return this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const consentsResult = await tx.consent.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });

      const passesResult = await tx.contextPass.updateMany({
        where: {
          userId,
          status: ContextPassStatus.ACTIVE,
          revokedAt: null,
        },
        data: {
          status: ContextPassStatus.REVOKED,
          revokedAt: now,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          actorRole: 'STUDENT',
          action: 'CONSENT_REVOKED',
          resourceType: 'CONSENT',
          resourceId: userId,
          outcome: AuditOutcome.SUCCESS,
          ipHash,
          metadata: {
            revokedConsentsCount: consentsResult.count,
            revokedPassesCount: passesResult.count,
          },
        },
      });

      const hasRevocations = consentsResult.count > 0 || passesResult.count > 0;
      return {
        revokedConsentsCount: consentsResult.count,
        revokedPassesCount: passesResult.count,
        revokedAt: hasRevocations ? now.toISOString() : null,
      };
    });
  }

  async recordBreathingSession(
    input: RecordBreathingSessionPersistenceInput,
  ): Promise<RecordedBreathingSession> {
    const created = await this.prisma.calmToolSession.create({
      data: {
        userId: input.userId,
        toolType: CalmToolType.BREATHING,
        durationSeconds: input.durationSeconds,
        preDistressLevel: input.preDistressLevel,
        postDistressLevel: input.postDistressLevel,
        completed: input.completed,
        structuredPayloadEncrypted: null,
        encryptionKeyVersion: null,
      },
    });

    return {
      id: created.id,
      userId: created.userId,
      durationSeconds: created.durationSeconds,
      createdAt: created.createdAt.toISOString(),
    };
  }
}
