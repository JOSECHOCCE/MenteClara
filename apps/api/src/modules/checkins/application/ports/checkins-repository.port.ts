/** Token de inyección hexagonal para persistencia de check-ins diarios. */
export const CHECKINS_REPOSITORY_PORT = Symbol('CHECKINS_REPOSITORY_PORT');

export interface UpsertCheckinRecordInput {
  userId: string;
  checkinDateUtc: Date;
  moodScore: number;
  sleepScore: number;
  academicLoadScore: number;
  shortNoteEncrypted: string | null;
  encryptionKeyVersion: number | null;
}

export interface StoredCheckinRecord {
  id: string;
  checkinDate: string;
  moodScore: number;
  sleepScore: number;
  academicLoadScore: number;
  hasEncryptedNote: boolean;
  createdAt: Date;
}

export interface CheckinsRepositoryPort {
  upsertDailyCheckin(input: UpsertCheckinRecordInput): Promise<StoredCheckinRecord>;
  listUserCheckinsSince(userId: string, sinceDateUtc: Date): Promise<StoredCheckinRecord[]>;
}
