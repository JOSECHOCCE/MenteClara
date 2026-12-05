import type {
  ContextPassStatus,
  Dimension,
  DimensionSeverity,
  RiskLevel,
  ScreeningStatus,
} from '@campusmente/contracts';

/** Token de inyección hexagonal para la persistencia de pases discretos de contexto. */
export const CONTEXT_PASSES_REPOSITORY_PORT = Symbol('CONTEXT_PASSES_REPOSITORY_PORT');

export interface ScreeningSourceForPass {
  screeningId: string;
  userId: string;
  studentAlias: string;
  facultyName: string;
  schoolName: string;
  academicCycle: number | null;
  status: ScreeningStatus;
  overallRiskLevel: RiskLevel;
  crisisDetected: boolean;
  completedAt: Date;
  triggersSelected: string[];
  dimensions: Array<{
    dimension: Dimension;
    rawScore: number;
    maxScore: number;
    normalizedPct: number;
    severity: DimensionSeverity;
    interpretationKey: string;
  }>;
  psychologistBriefEncrypted: string | null;
}

export interface CreateContextPassRecordInput {
  id: string;
  userId: string;
  screeningId: string;
  qrTokenHash: string;
  shortCodeHash: string;
  shortCodeHint: string;
  encryptedClinicalSnapshot: string;
  encryptionKeyVersion: number;
  expiresAt: Date;
  revokedAtForPrevious: Date;
}

export interface StoredContextPass {
  id: string;
  userId: string;
  screeningId: string;
  shortCodeHint: string;
  encryptedClinicalSnapshot: string;
  encryptionKeyVersion: number;
  status: ContextPassStatus;
  expiresAt: Date;
  revokedAt: Date | null;
  attendedAt: Date | null;
  attendedByPsychologistId: string | null;
  createdAt: Date;
}

export interface ContextPassesRepositoryPort {
  findOwnedScreeningForPass(
    screeningId: string,
    userId: string,
  ): Promise<ScreeningSourceForPass | null>;
  issueContextPassRevokingPrevious(
    input: CreateContextPassRecordInput,
  ): Promise<{ id: string; createdAt: Date }>;
  findLatestStudentPass(userId: string): Promise<StoredContextPass | null>;
  findPassById(passId: string): Promise<StoredContextPass | null>;
  findPassByQrTokenHash(qrTokenHash: string): Promise<StoredContextPass | null>;
  findPassByShortCodeHash(shortCodeHash: string): Promise<StoredContextPass | null>;
  markPassRevoked(
    passId: string,
    userId: string,
    revokedAt: Date,
  ): Promise<{ revokedAt: Date } | null>;
  markPassExpired(passId: string): Promise<void>;
  markPassAttendedAtomically(
    passId: string,
    psychologistUserId: string,
    now: Date,
  ): Promise<boolean>;
}
