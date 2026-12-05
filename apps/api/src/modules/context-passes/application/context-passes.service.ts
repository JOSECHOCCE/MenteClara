import { randomUUID } from 'node:crypto';
import {
  ContextPassClinicalSnapshotSchema,
  ScreeningAiOutputSchema,
  type ActiveContextPassResponse,
  type AttendContextPassResponse,
  type ContextPassClinicalSnapshot,
  type IssueContextPassResponse,
  type ResolveContextPassRequest,
  type ResolveContextPassResponse,
  type RevokeContextPassResponse,
} from '@campusmente/contracts';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditLogService } from '../../../core/audit/audit-log.service';
import { DomainHttpException } from '../../../core/http/domain-http.exception';
import { CRYPTO_PORT, CryptoPort } from '../../../core/ports/crypto.port';
import { CheckinsService } from '../../checkins/application/checkins.service';
import {
  computeContextPassExpiry,
  generateOpaqueQrToken,
  generateUnambiguousShortCode,
  normalizeShortCode,
} from '../domain/context-pass-token.helper';
import {
  CONTEXT_PASSES_REPOSITORY_PORT,
  ContextPassesRepositoryPort,
  StoredContextPass,
} from './ports/context-passes-repository.port';

@Injectable()
export class ContextPassesService {
  constructor(
    @Inject(CONTEXT_PASSES_REPOSITORY_PORT)
    private readonly contextPassesRepository: ContextPassesRepositoryPort,
    @Inject(CheckinsService)
    private readonly checkinsService: CheckinsService,
    @Inject(CRYPTO_PORT)
    private readonly cryptoPort: CryptoPort,
    @Inject(AuditLogService)
    private readonly auditLogService: AuditLogService,
  ) {}

  async issuePass(
    userId: string,
    screeningId: string,
    clientIp: string | null,
  ): Promise<IssueContextPassResponse> {
    const source = await this.contextPassesRepository.findOwnedScreeningForPass(
      screeningId,
      userId,
    );
    if (!source) {
      throw new NotFoundException('Evaluación no encontrada para el estudiante autenticado.');
    }

    let psychologistBrief: ContextPassClinicalSnapshot['psychologistBrief'] = null;
    if (source.psychologistBriefEncrypted) {
      const decryptedBrief = await this.cryptoPort.decryptText(
        source.psychologistBriefEncrypted,
        `screening:psychologist-brief:${source.screeningId}`,
      );
      psychologistBrief = ScreeningAiOutputSchema.shape.psychologistBrief.parse(
        JSON.parse(decryptedBrief),
      );
    }

    const recentTrends = await this.checkinsService.getTrends(userId, '7d');

    const snapshot: ContextPassClinicalSnapshot = ContextPassClinicalSnapshotSchema.parse({
      studentAlias: source.studentAlias,
      facultyName: source.facultyName,
      schoolName: source.schoolName,
      academicCycle: source.academicCycle,
      screeningId: source.screeningId,
      screeningStatus: source.status,
      overallRiskLevel: source.overallRiskLevel,
      crisisDetected: source.crisisDetected,
      completedAt: source.completedAt.toISOString(),
      triggersSelected: source.triggersSelected,
      dimensions: source.dimensions,
      psychologistBrief,
      recentCheckins: {
        window: '7d',
        entriesCount: recentTrends.series.length,
        currentStreakDays: recentTrends.currentStreakDays,
        averages: recentTrends.averages,
        deteriorationAlert: recentTrends.deteriorationAlert,
      },
    });

    const passId = randomUUID();
    const now = new Date();
    const expiresAt = computeContextPassExpiry(now);

    const qrToken = generateOpaqueQrToken();
    const shortCode = generateUnambiguousShortCode();
    const qrTokenHash = this.cryptoPort.sha256Hex(qrToken);
    const shortCodeHash = this.cryptoPort.hmacSha256(shortCode, 'short_code');
    const shortCodeHint = shortCode.slice(0, 2);

    const encryptedClinicalSnapshot = await this.cryptoPort.encryptText(
      JSON.stringify(snapshot),
      `context-pass:snapshot:${passId}`,
    );
    const encryptionKeyVersion = this.cryptoPort.getActiveKeyVersion();

    const created = await this.contextPassesRepository.issueContextPassRevokingPrevious({
      id: passId,
      userId,
      screeningId: source.screeningId,
      qrTokenHash,
      shortCodeHash,
      shortCodeHint,
      encryptedClinicalSnapshot,
      encryptionKeyVersion,
      expiresAt,
      revokedAtForPrevious: now,
    });

    await this.auditLogService.recordEvent({
      actorUserId: userId,
      actorRole: 'STUDENT',
      action: 'CONTEXT_PASS_ISSUED',
      resourceType: 'CONTEXT_PASS',
      resourceId: created.id,
      outcome: 'SUCCESS',
      ipAddress: clientIp,
      metadata: {
        screeningId: source.screeningId,
        expiresAt: expiresAt.toISOString(),
      },
    });

    return {
      passId: created.id,
      screeningId: source.screeningId,
      status: 'ACTIVE',
      qrToken,
      shortCode,
      shortCodeHint,
      expiresAt: expiresAt.toISOString(),
      createdAt: created.createdAt.toISOString(),
    };
  }

  async getActivePassMetadata(userId: string): Promise<ActiveContextPassResponse> {
    const latest = await this.contextPassesRepository.findLatestStudentPass(userId);
    if (!latest) {
      return { pass: null };
    }

    const now = new Date();
    if (latest.status === 'ACTIVE' && latest.expiresAt <= now) {
      await this.contextPassesRepository.markPassExpired(latest.id);
      return { pass: null };
    }

    return {
      pass: {
        passId: latest.id,
        screeningId: latest.screeningId,
        status: latest.status,
        shortCodeHint: latest.shortCodeHint,
        expiresAt: latest.expiresAt.toISOString(),
        attendedAt: latest.attendedAt ? latest.attendedAt.toISOString() : null,
        createdAt: latest.createdAt.toISOString(),
      },
    };
  }

  async revokePass(
    userId: string,
    passId: string,
    clientIp: string | null,
  ): Promise<RevokeContextPassResponse> {
    const now = new Date();
    const revoked = await this.contextPassesRepository.markPassRevoked(passId, userId, now);
    if (!revoked) {
      throw new DomainHttpException(
        404,
        'PASS_NOT_FOUND_OR_INACTIVE',
        'El pase de contexto no existe o ya no se encuentra activo.',
      );
    }

    await this.auditLogService.recordEvent({
      actorUserId: userId,
      actorRole: 'STUDENT',
      action: 'CONTEXT_PASS_REVOKED',
      resourceType: 'CONTEXT_PASS',
      resourceId: passId,
      outcome: 'SUCCESS',
      ipAddress: clientIp,
      metadata: {
        revokedAt: revoked.revokedAt.toISOString(),
      },
    });

    return {
      passId,
      status: 'REVOKED',
      revokedAt: revoked.revokedAt.toISOString(),
    };
  }

  async resolvePassForPsychologist(
    psychologistUserId: string,
    dto: ResolveContextPassRequest,
    clientIp: string | null,
  ): Promise<ResolveContextPassResponse> {
    let pass: StoredContextPass | null = null;
    let resolutionMethod: 'QR' | 'SHORT_CODE';

    if (dto.qrToken) {
      resolutionMethod = 'QR';
      const qrTokenHash = this.cryptoPort.sha256Hex(dto.qrToken);
      pass = await this.contextPassesRepository.findPassByQrTokenHash(qrTokenHash);
    } else {
      resolutionMethod = 'SHORT_CODE';
      const normalized = normalizeShortCode(dto.shortCode ?? '');
      const shortCodeHash = this.cryptoPort.hmacSha256(normalized, 'short_code');
      pass = await this.contextPassesRepository.findPassByShortCodeHash(shortCodeHash);
    }

    const now = new Date();
    if (!pass || pass.status === 'REVOKED' || pass.status === 'ATTENDED') {
      await this.auditLogService.recordEvent({
        actorUserId: psychologistUserId,
        actorRole: 'PSYCHOLOGIST',
        action: 'CONTEXT_PASS_RESOLVE_DENIED',
        resourceType: 'CONTEXT_PASS',
        resourceId: pass?.id ?? null,
        outcome: 'DENIED',
        ipAddress: clientIp,
        metadata: {
          resolutionMethod,
          reason: pass ? pass.status : 'NOT_FOUND',
        },
      });
      throw new DomainHttpException(
        404,
        'PASS_NOT_FOUND_OR_INACTIVE',
        'El pase de contexto no existe o ya no se encuentra activo.',
      );
    }

    if (pass.status === 'EXPIRED' || pass.expiresAt <= now) {
      if (pass.status === 'ACTIVE') {
        await this.contextPassesRepository.markPassExpired(pass.id);
      }
      await this.auditLogService.recordEvent({
        actorUserId: psychologistUserId,
        actorRole: 'PSYCHOLOGIST',
        action: 'CONTEXT_PASS_RESOLVE_EXPIRED',
        resourceType: 'CONTEXT_PASS',
        resourceId: pass.id,
        outcome: 'DENIED',
        ipAddress: clientIp,
        metadata: { resolutionMethod },
      });
      throw new DomainHttpException(
        410,
        'PASS_EXPIRED',
        'El pase de contexto ha expirado (vigencia máxima de 7 días).',
      );
    }

    const decryptedJson = await this.cryptoPort.decryptText(
      pass.encryptedClinicalSnapshot,
      `context-pass:snapshot:${pass.id}`,
    );
    const snapshot = ContextPassClinicalSnapshotSchema.parse(JSON.parse(decryptedJson));

    await this.auditLogService.recordEvent({
      actorUserId: psychologistUserId,
      actorRole: 'PSYCHOLOGIST',
      action: 'CONTEXT_PASS_RESOLVED',
      resourceType: 'CONTEXT_PASS',
      resourceId: pass.id,
      outcome: 'SUCCESS',
      ipAddress: clientIp,
      metadata: {
        resolutionMethod,
      },
    });

    return {
      passId: pass.id,
      status: pass.status,
      shortCodeHint: pass.shortCodeHint,
      expiresAt: pass.expiresAt.toISOString(),
      attendedAt: pass.attendedAt ? pass.attendedAt.toISOString() : null,
      snapshot,
    };
  }

  async markPassAttended(
    psychologistUserId: string,
    passId: string,
    clientIp: string | null,
  ): Promise<AttendContextPassResponse> {
    const now = new Date();
    const updated = await this.contextPassesRepository.markPassAttendedAtomically(
      passId,
      psychologistUserId,
      now,
    );

    if (!updated) {
      const existing = await this.contextPassesRepository.findPassById(passId);
      if (existing && (existing.status === 'EXPIRED' || existing.expiresAt <= now)) {
        if (existing.status === 'ACTIVE') {
          await this.contextPassesRepository.markPassExpired(existing.id);
        }
        throw new DomainHttpException(
          410,
          'PASS_EXPIRED',
          'El pase de contexto ha expirado (vigencia máxima de 7 días).',
        );
      }
      throw new DomainHttpException(
        404,
        'PASS_NOT_FOUND_OR_INACTIVE',
        'El pase de contexto no existe o ya no se encuentra activo.',
      );
    }

    await this.auditLogService.recordEvent({
      actorUserId: psychologistUserId,
      actorRole: 'PSYCHOLOGIST',
      action: 'CONTEXT_PASS_ATTENDED',
      resourceType: 'CONTEXT_PASS',
      resourceId: passId,
      outcome: 'SUCCESS',
      ipAddress: clientIp,
      metadata: {
        attendedAt: now.toISOString(),
      },
    });

    return {
      passId,
      status: 'ATTENDED',
      attendedAt: now.toISOString(),
      attendedByPsychologistId: psychologistUserId,
    };
  }
}
