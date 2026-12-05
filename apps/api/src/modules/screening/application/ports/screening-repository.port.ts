import type {
  Dimension,
  DimensionSeverity,
  RecommendedToolCode,
  RiskLevel,
  ScreeningStatus,
} from '@campusmente/contracts';

/** Token de inyección hexagonal para la persistencia de tamizajes, puntajes, crisis y reportes IA. */
export const SCREENING_REPOSITORY_PORT = Symbol('SCREENING_REPOSITORY_PORT');

export interface StudentAcademicSnapshot {
  schoolId: string;
  schoolName: string;
  facultyName: string;
  academicCycle: number | null;
}

export interface ScreeningAnswerInput {
  instrumentCode: string;
  questionCode: string;
  rawValue: number;
}

export interface ScreeningDimensionRecord {
  dimension: Dimension;
  rawScore: number;
  maxScore: number;
  normalizedPct: number;
  severity: DimensionSeverity;
  interpretationKey: string;
}

export interface CreateScreeningRecordInput {
  id?: string;
  userId: string;
  schoolIdSnapshot: string;
  academicCycleSnapshot: number | null;
  status: ScreeningStatus;
  overallRiskLevel: RiskLevel;
  triggersSelected: string[];
  freeTextEncrypted: string | null;
  encryptionKeyVersion: number | null;
  aiJobId?: string | null;
  answers: ScreeningAnswerInput[];
  dimensions: ScreeningDimensionRecord[];
  crisisTriggerSource: string | null;
}

export interface StoredAiReportStudentView {
  empathicReflection: string;
  dimensionConnections: string[];
  recommendedTools: RecommendedToolCode[];
  suggestUnschVisit: boolean;
  practicalNextStep: string;
  ragChunkIds: string[];
  modelUsed: string;
  tierUsed: string;
  fallbackUsed: boolean;
  createdAt: Date;
}

export interface StoredScreeningDetail {
  id: string;
  userId: string;
  schoolIdSnapshot: string;
  academicCycleSnapshot: number | null;
  status: ScreeningStatus;
  overallRiskLevel: RiskLevel;
  triggersSelected: string[];
  completedAt: Date;
  dimensions: ScreeningDimensionRecord[];
  aiReport: StoredAiReportStudentView | null;
  crisisEvent: {
    triggerSource: string;
    acknowledgedResourcesAt: Date | null;
  } | null;
}

export interface ScreeningForWorkerRecord {
  id: string;
  userId: string;
  status: ScreeningStatus;
  overallRiskLevel: RiskLevel;
  schoolName: string;
  facultyName: string;
  academicCycleSnapshot: number | null;
  triggersSelected: string[];
  freeTextEncrypted: string | null;
  dimensions: ScreeningDimensionRecord[];
}

export interface SaveAiReportInput {
  screeningId: string;
  finalStatus: 'AI_COMPLETED' | 'AI_FALLBACK';
  studentEmpathicSummary: string;
  dimensionConnections: string[];
  primaryAcademicStressors: string[];
  suggestUnschVisit: boolean;
  practicalNextStep: string;
  recommendedTools: RecommendedToolCode[];
  ragChunkIds: string[];
  psychologistBriefEncrypted: string;
  encryptionKeyVersion: number;
  modelUsed: string;
  tierUsed: string;
  gatewayCached: boolean;
  latencyMs: number;
  totalTokens: number;
  fallbackUsed: boolean;
}

export interface PaginatedScreeningsResult {
  items: StoredScreeningDetail[];
  total: number;
}

export interface ScreeningRepositoryPort {
  getStudentAcademicSnapshot(userId: string): Promise<StudentAcademicSnapshot | null>;
  createScreening(input: CreateScreeningRecordInput): Promise<{ id: string; completedAt: Date }>;
  updateAiJobId(screeningId: string, aiJobId: string): Promise<void>;
  findStudentScreeningById(
    screeningId: string,
    userId: string,
  ): Promise<StoredScreeningDetail | null>;
  listStudentScreenings(
    userId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedScreeningsResult>;
  findScreeningForWorker(screeningId: string): Promise<ScreeningForWorkerRecord | null>;
  saveAiPreclinicalReport(input: SaveAiReportInput): Promise<{ createdAt: Date }>;
  acknowledgeCrisisResources(
    screeningId: string,
    userId: string,
    acknowledgedAt: Date,
  ): Promise<{ acknowledgedResourcesAt: Date } | null>;
}
