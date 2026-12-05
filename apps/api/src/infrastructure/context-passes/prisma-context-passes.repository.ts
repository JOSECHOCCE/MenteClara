import type {
  ContextPassStatus,
  Dimension,
  DimensionSeverity,
  RiskLevel,
  ScreeningStatus,
} from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import {
  ContextPassesRepositoryPort,
  CreateContextPassRecordInput,
  ScreeningSourceForPass,
  StoredContextPass,
} from '../../modules/context-passes/application/ports/context-passes-repository.port';
import { PrismaService } from '../database/prisma.service';

const DIMENSION_ORDER: Readonly<Record<Dimension, number>> = {
  ANXIETY: 0,
  MOOD: 1,
  ACADEMIC_BURNOUT: 2,
  SLEEP: 3,
  ACUTE_RISK: 4,
};

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function mapContextPass(row: {
  id: string;
  userId: string;
  screeningId: string;
  shortCodeHint: string;
  encryptedClinicalSnapshot: string;
  encryptionKeyVersion: number;
  status: string;
  expiresAt: Date;
  revokedAt: Date | null;
  attendedAt: Date | null;
  attendedByPsychologistId: string | null;
  createdAt: Date;
}): StoredContextPass {
  return {
    id: row.id,
    userId: row.userId,
    screeningId: row.screeningId,
    shortCodeHint: row.shortCodeHint.trim(),
    encryptedClinicalSnapshot: row.encryptedClinicalSnapshot,
    encryptionKeyVersion: row.encryptionKeyVersion,
    status: row.status as ContextPassStatus,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    attendedAt: row.attendedAt,
    attendedByPsychologistId: row.attendedByPsychologistId,
    createdAt: row.createdAt,
  };
}

@Injectable()
export class PrismaContextPassesRepository implements ContextPassesRepositoryPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async findOwnedScreeningForPass(
    screeningId: string,
    userId: string,
  ): Promise<ScreeningSourceForPass | null> {
    const row = await this.prisma.screening.findFirst({
      where: { id: screeningId, userId },
      select: {
        id: true,
        userId: true,
        academicCycleSnapshot: true,
        status: true,
        overallRiskLevel: true,
        triggersSelected: true,
        completedAt: true,
        user: {
          select: { displayAlias: true },
        },
        school: {
          select: {
            name: true,
            faculty: { select: { name: true } },
          },
        },
        dimensionScores: {
          select: {
            dimension: true,
            rawScore: true,
            maxScore: true,
            normalizedPct: true,
            severity: true,
            interpretationKey: true,
          },
        },
        aiReport: {
          select: { psychologistBriefEncrypted: true },
        },
        crisisEvent: {
          select: { id: true },
        },
      },
    });

    if (!row) {
      return null;
    }

    return {
      screeningId: row.id,
      userId: row.userId,
      studentAlias: row.user.displayAlias?.trim() || 'Estudiante UNSCH',
      facultyName: row.school.faculty.name,
      schoolName: row.school.name,
      academicCycle: row.academicCycleSnapshot,
      status: row.status as ScreeningStatus,
      overallRiskLevel: row.overallRiskLevel as RiskLevel,
      crisisDetected: row.status === 'CRISIS_LOCKED' || row.crisisEvent !== null,
      completedAt: row.completedAt,
      triggersSelected: asStringArray(row.triggersSelected),
      dimensions: [...row.dimensionScores]
        .map((d) => ({
          dimension: d.dimension as Dimension,
          rawScore: d.rawScore,
          maxScore: d.maxScore,
          normalizedPct: Number(d.normalizedPct),
          severity: d.severity as DimensionSeverity,
          interpretationKey: d.interpretationKey,
        }))
        .sort((a, b) => DIMENSION_ORDER[a.dimension] - DIMENSION_ORDER[b.dimension]),
      psychologistBriefEncrypted: row.aiReport?.psychologistBriefEncrypted ?? null,
    };
  }

  async issueContextPassRevokingPrevious(
    input: CreateContextPassRecordInput,
  ): Promise<{ id: string; createdAt: Date }> {
    return this.prisma.$transaction(async (tx) => {
      await tx.contextPass.updateMany({
        where: { userId: input.userId, status: 'ACTIVE' },
        data: { status: 'REVOKED', revokedAt: input.revokedAtForPrevious },
      });

      const created = await tx.contextPass.create({
        data: {
          id: input.id,
          userId: input.userId,
          screeningId: input.screeningId,
          qrTokenHash: input.qrTokenHash,
          shortCodeHash: input.shortCodeHash,
          shortCodeHint: input.shortCodeHint,
          encryptedClinicalSnapshot: input.encryptedClinicalSnapshot,
          encryptionKeyVersion: input.encryptionKeyVersion,
          status: 'ACTIVE',
          expiresAt: input.expiresAt,
        },
        select: { id: true, createdAt: true },
      });

      return created;
    });
  }

  async findLatestStudentPass(userId: string): Promise<StoredContextPass | null> {
    const row = await this.prisma.contextPass.findFirst({
      where: {
        userId,
        status: { in: ['ACTIVE', 'ATTENDED'] },
      },
      orderBy: { createdAt: 'desc' },
    });
    return row ? mapContextPass(row) : null;
  }

  async findPassById(passId: string): Promise<StoredContextPass | null> {
    const row = await this.prisma.contextPass.findUnique({ where: { id: passId } });
    return row ? mapContextPass(row) : null;
  }

  async findPassByQrTokenHash(qrTokenHash: string): Promise<StoredContextPass | null> {
    const row = await this.prisma.contextPass.findUnique({ where: { qrTokenHash } });
    return row ? mapContextPass(row) : null;
  }

  async findPassByShortCodeHash(shortCodeHash: string): Promise<StoredContextPass | null> {
    const row = await this.prisma.contextPass.findUnique({ where: { shortCodeHash } });
    return row ? mapContextPass(row) : null;
  }

  async markPassRevoked(
    passId: string,
    userId: string,
    revokedAt: Date,
  ): Promise<{ revokedAt: Date } | null> {
    const existing = await this.prisma.contextPass.findFirst({
      where: { id: passId, userId },
      select: { id: true, status: true, revokedAt: true },
    });

    if (!existing || (existing.status !== 'ACTIVE' && existing.status !== 'REVOKED')) {
      return null;
    }

    if (existing.status === 'REVOKED' && existing.revokedAt) {
      return { revokedAt: existing.revokedAt };
    }

    const updated = await this.prisma.contextPass.update({
      where: { id: existing.id },
      data: { status: 'REVOKED', revokedAt },
      select: { revokedAt: true },
    });
    return { revokedAt: updated.revokedAt ?? revokedAt };
  }

  async markPassExpired(passId: string): Promise<void> {
    await this.prisma.contextPass.updateMany({
      where: { id: passId, status: 'ACTIVE' },
      data: { status: 'EXPIRED' },
    });
  }

  async markPassAttendedAtomically(
    passId: string,
    psychologistUserId: string,
    now: Date,
  ): Promise<boolean> {
    const updated = await this.prisma.contextPass.updateMany({
      where: {
        id: passId,
        status: 'ACTIVE',
        expiresAt: { gt: now },
      },
      data: {
        status: 'ATTENDED',
        attendedAt: now,
        attendedByPsychologistId: psychologistUserId,
      },
    });
    return updated.count === 1;
  }
}
