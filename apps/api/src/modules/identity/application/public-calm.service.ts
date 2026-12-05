import type {
  PublicCalmBreathingRequest,
  PublicCalmBreathingResponse,
} from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { CRYPTO_PORT, CryptoPort } from '../../../core/ports/crypto.port';
import { SESSION_STORE_PORT, SessionStorePort } from '../../../core/ports/session-store.port';
import { CONSENT_REPOSITORY_PORT, ConsentRepositoryPort } from './ports/consent-repository.port';

@Injectable()
export class PublicCalmService {
  constructor(
    @Inject(CONSENT_REPOSITORY_PORT) private readonly consentRepo: ConsentRepositoryPort,
    @Inject(CRYPTO_PORT) private readonly crypto: CryptoPort,
    @Inject(SESSION_STORE_PORT) private readonly sessionStore: SessionStorePort,
  ) {}

  async recordBreathingCompletion(
    dto: PublicCalmBreathingRequest,
    rawSessionToken?: string,
  ): Promise<PublicCalmBreathingResponse> {
    const linkedUserId = await this.resolveOptionalStudentUserId(rawSessionToken);
    const saved = await this.consentRepo.recordBreathingSession({
      userId: linkedUserId,
      durationSeconds: dto.durationSeconds ?? null,
      preDistressLevel: dto.preDistressLevel ?? null,
      postDistressLevel: dto.postDistressLevel ?? null,
      completed: dto.completed,
    });

    return {
      recorded: true,
      sessionId: saved.id,
      toolType: 'BREATHING',
      pattern: dto.pattern,
      linkedToStudentSession: saved.userId !== null,
      durationSeconds: saved.durationSeconds,
      createdAt: saved.createdAt,
    };
  }

  private async resolveOptionalStudentUserId(rawSessionToken?: string): Promise<string | null> {
    if (!rawSessionToken || rawSessionToken.trim().length === 0) {
      return null;
    }

    const sessionId = this.crypto.sha256Hex(rawSessionToken);
    const session = await this.sessionStore.getSession(sessionId);
    if (!session || session.status !== 'ACTIVE' || session.role !== 'STUDENT') {
      return null;
    }

    const expiresMs = Date.parse(session.expiresAt);
    if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
      return null;
    }

    return session.userId;
  }
}
