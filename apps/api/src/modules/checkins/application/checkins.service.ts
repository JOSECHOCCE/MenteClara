import type {
  CheckinTrendsResponse,
  CheckinWindow,
  UpsertDailyCheckinRequest,
  UpsertDailyCheckinResponse,
} from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { AuditLogService } from '../../../core/audit/audit-log.service';
import { CRYPTO_PORT, CryptoPort } from '../../../core/ports/crypto.port';
import {
  CRISIS_CONTAINMENT_PROTOCOL,
  evaluateCrisisFirewall,
} from '../../screening/domain/crisis-firewall';
import { sanitizeStudentFreeText } from '../../screening/domain/screening-narrative.helper';
import {
  computeCheckinTrends,
  formatLimaCalendarDate,
  parseCalendarDateUtc,
  shiftCalendarDate,
} from '../domain/checkin-trends.engine';
import { CHECKINS_REPOSITORY_PORT, CheckinsRepositoryPort } from './ports/checkins-repository.port';

const STREAK_LOOKBACK_DAYS = 90;

function cloneCrisisProtocol() {
  return {
    emergencyContacts: CRISIS_CONTAINMENT_PROTOCOL.emergencyContacts.map((c) => ({ ...c })),
    safetySteps: [...CRISIS_CONTAINMENT_PROTOCOL.safetySteps],
    groundingBreathing: CRISIS_CONTAINMENT_PROTOCOL.groundingBreathing,
  };
}

@Injectable()
export class CheckinsService {
  constructor(
    @Inject(CHECKINS_REPOSITORY_PORT)
    private readonly checkinsRepository: CheckinsRepositoryPort,
    @Inject(CRYPTO_PORT)
    private readonly cryptoPort: CryptoPort,
    @Inject(AuditLogService)
    private readonly auditLogService: AuditLogService,
  ) {}

  async upsertTodayCheckin(
    userId: string,
    dto: UpsertDailyCheckinRequest,
    clientIp: string | null,
  ): Promise<UpsertDailyCheckinResponse> {
    const todayLima = formatLimaCalendarDate(new Date());
    const checkinDateUtc = parseCalendarDateUtc(todayLima);
    const sanitizedNote = sanitizeStudentFreeText(dto.shortNote)?.slice(0, 200) ?? null;

    let crisisDetected = false;
    let crisisTriggerSource: string | null = null;
    if (sanitizedNote !== null) {
      const crisis = evaluateCrisisFirewall({
        phq9Item9: 0,
        safetyDirectConfirmation: 0,
        freeText: sanitizedNote,
      });
      crisisDetected = crisis.triggered;
      crisisTriggerSource = crisis.triggerSource;
    }

    let shortNoteEncrypted: string | null = null;
    let encryptionKeyVersion: number | null = null;
    if (sanitizedNote !== null) {
      shortNoteEncrypted = await this.cryptoPort.encryptText(
        sanitizedNote,
        `checkin:note:${userId}`,
      );
      encryptionKeyVersion = this.cryptoPort.getActiveKeyVersion();
    }

    const saved = await this.checkinsRepository.upsertDailyCheckin({
      userId,
      checkinDateUtc,
      moodScore: dto.moodScore,
      sleepScore: dto.sleepScore,
      academicLoadScore: dto.academicLoadScore,
      shortNoteEncrypted,
      encryptionKeyVersion,
    });

    if (crisisDetected) {
      await this.auditLogService.recordEvent({
        actorUserId: userId,
        actorRole: 'STUDENT',
        action: 'DAILY_CHECKIN_CRISIS_DETECTED',
        resourceType: 'DAILY_CHECKIN',
        resourceId: saved.id,
        outcome: 'SUCCESS',
        ipAddress: clientIp,
        metadata: {
          checkinDate: saved.checkinDate,
          triggerSource: crisisTriggerSource,
        },
      });
    }

    return {
      checkinId: saved.id,
      checkinDate: saved.checkinDate,
      moodScore: saved.moodScore,
      sleepScore: saved.sleepScore,
      academicLoadScore: saved.academicLoadScore,
      hasEncryptedNote: saved.hasEncryptedNote,
      crisisDetected,
      crisisProtocol: crisisDetected ? cloneCrisisProtocol() : null,
      createdAt: saved.createdAt.toISOString(),
    };
  }

  async getTrends(userId: string, window: CheckinWindow): Promise<CheckinTrendsResponse> {
    const todayLima = formatLimaCalendarDate(new Date());
    const sinceDateStr = shiftCalendarDate(todayLima, -STREAK_LOOKBACK_DAYS);
    const rows = await this.checkinsRepository.listUserCheckinsSince(
      userId,
      parseCalendarDateUtc(sinceDateStr),
    );

    return computeCheckinTrends({
      window,
      todayLima,
      entries: rows.map((row) => ({
        checkinDate: row.checkinDate,
        moodScore: row.moodScore,
        sleepScore: row.sleepScore,
        academicLoadScore: row.academicLoadScore,
        hasEncryptedNote: row.hasEncryptedNote,
      })),
    });
  }
}
