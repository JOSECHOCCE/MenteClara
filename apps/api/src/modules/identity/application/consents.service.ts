import {
  ACTIVE_CONSENT_VERSION,
  type AcceptConsentRequest,
  type ConsentDisclaimers,
  type ConsentRecord,
  type CurrentConsentResponse,
  type RevokeConsentResponse,
} from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { DomainHttpException } from '../../../core/http/domain-http.exception';
import { CRYPTO_PORT, CryptoPort } from '../../../core/ports/crypto.port';
import { CONSENT_REPOSITORY_PORT, ConsentRepositoryPort } from './ports/consent-repository.port';

const CONSENT_DISCLAIMERS: ConsentDisclaimers = {
  preventiveOrientationOnly:
    'MenteClara realiza orientación preventiva y acompañamiento estudiantil; no emite diagnóstico médico ni sustituye atención psicológica o psiquiátrica profesional (RN-02).',
  aiSafeProcessing:
    'La síntesis orientativa asistida por IA se ejecuta bajo resguardo ético, sin fines diagnósticos ni prescripción farmacológica.',
  anonymizedStatsOptional:
    'Tu participación agregada y anonimizada en estadísticas preventivas por facultad UNSCH es opcional.',
};

function isRecordActiveForVersion(record: ConsentRecord | null): boolean {
  return (
    record !== null &&
    record.revokedAt === null &&
    record.version === ACTIVE_CONSENT_VERSION &&
    record.acceptedScreening &&
    record.acceptedAiProcessing
  );
}

@Injectable()
export class ConsentsService {
  constructor(
    @Inject(CONSENT_REPOSITORY_PORT) private readonly consentRepo: ConsentRepositoryPort,
    @Inject(CRYPTO_PORT) private readonly crypto: CryptoPort,
  ) {}

  async getCurrentConsent(userId: string): Promise<CurrentConsentResponse> {
    const consent = await this.consentRepo.findLatestConsentForUser(userId);
    return {
      currentVersion: ACTIVE_CONSENT_VERSION,
      hasActiveConsent: isRecordActiveForVersion(consent),
      disclaimers: CONSENT_DISCLAIMERS,
      consent,
    };
  }

  async acceptConsent(
    userId: string,
    dto: AcceptConsentRequest,
    clientIp: string,
  ): Promise<CurrentConsentResponse> {
    if (dto.version !== undefined && dto.version !== ACTIVE_CONSENT_VERSION) {
      throw new DomainHttpException(
        400,
        'VALIDATION_ERROR',
        `Versión de consentimiento inválida; versión vigente requerida: ${ACTIVE_CONSENT_VERSION}.`,
      );
    }

    const ipHash = this.crypto.hmacSha256(clientIp, 'ip');
    const consent = await this.consentRepo.acceptConsent({
      userId,
      version: ACTIVE_CONSENT_VERSION,
      acceptedScreening: dto.acceptedScreening,
      acceptedAiProcessing: dto.acceptedAiProcessing,
      acceptedAnonymizedStats: dto.acceptedAnonymizedStats,
      ipHash,
    });

    return {
      currentVersion: ACTIVE_CONSENT_VERSION,
      hasActiveConsent: true,
      disclaimers: CONSENT_DISCLAIMERS,
      consent,
    };
  }

  async revokeConsent(userId: string, clientIp: string): Promise<RevokeConsentResponse> {
    const ipHash = this.crypto.hmacSha256(clientIp, 'ip');
    const outcome = await this.consentRepo.revokeConsentAndPasses(userId, ipHash);
    return {
      revoked: outcome.revokedConsentsCount > 0 || outcome.revokedPassesCount > 0,
      revokedConsentsCount: outcome.revokedConsentsCount,
      revokedPassesCount: outcome.revokedPassesCount,
      revokedAt: outcome.revokedAt,
    };
  }

  async hasActiveConsent(userId: string): Promise<boolean> {
    return this.consentRepo.hasActiveConsent(userId, ACTIVE_CONSENT_VERSION);
  }
}
