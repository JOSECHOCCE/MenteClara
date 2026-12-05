import type { CalmToolType } from '@campusmente/contracts';

/** Token de inyección hexagonal para la persistencia de sesiones de micro-herramientas de calma. */
export const CALM_TOOLS_REPOSITORY_PORT = Symbol('CALM_TOOLS_REPOSITORY_PORT');

export interface CreateCalmToolSessionRecordInput {
  userId: string;
  screeningId: string | null;
  toolType: CalmToolType;
  preDistressLevel: number | null;
  postDistressLevel: number | null;
  structuredPayloadEncrypted: string | null;
  encryptionKeyVersion: number | null;
  completed: boolean;
  durationSeconds: number | null;
}

export interface StoredCalmToolSession {
  id: string;
  userId: string;
  screeningId: string | null;
  toolType: CalmToolType;
  preDistressLevel: number | null;
  postDistressLevel: number | null;
  hasEncryptedPayload: boolean;
  completed: boolean;
  durationSeconds: number | null;
  createdAt: Date;
}

export interface CalmToolsRepositoryPort {
  verifyScreeningOwnership(screeningId: string, userId: string): Promise<boolean>;
  createSession(input: CreateCalmToolSessionRecordInput): Promise<{ id: string; createdAt: Date }>;
  listUserSessions(userId: string, limit: number): Promise<StoredCalmToolSession[]>;
}
