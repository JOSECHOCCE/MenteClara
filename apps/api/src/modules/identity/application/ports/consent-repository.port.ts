import type { ConsentRecord } from '@campusmente/contracts';

/** Token hexagonal para persistencia de consentimientos y sesiones públicas de respiración. */
export const CONSENT_REPOSITORY_PORT = Symbol('CONSENT_REPOSITORY_PORT');

export interface AcceptConsentPersistenceInput {
  userId: string;
  version: string;
  acceptedScreening: boolean;
  acceptedAiProcessing: boolean;
  acceptedAnonymizedStats: boolean;
  ipHash: string;
}

export interface RevokeConsentPersistenceOutcome {
  revokedConsentsCount: number;
  revokedPassesCount: number;
  revokedAt: string | null;
}

export interface RecordBreathingSessionPersistenceInput {
  userId: string | null;
  durationSeconds: number | null;
  preDistressLevel: number | null;
  postDistressLevel: number | null;
  completed: boolean;
}

export interface RecordedBreathingSession {
  id: string;
  userId: string | null;
  durationSeconds: number | null;
  createdAt: string;
}

/** Puerto de repositorio de consentimientos y ejercicios de respiración (`application/` puro). */
export interface ConsentRepositoryPort {
  findLatestConsentForUser(userId: string): Promise<ConsentRecord | null>;
  hasActiveConsent(userId: string, activeVersion: string): Promise<boolean>;
  acceptConsent(input: AcceptConsentPersistenceInput): Promise<ConsentRecord>;
  revokeConsentAndPasses(userId: string, ipHash: string): Promise<RevokeConsentPersistenceOutcome>;
  recordBreathingSession(
    input: RecordBreathingSessionPersistenceInput,
  ): Promise<RecordedBreathingSession>;
}
