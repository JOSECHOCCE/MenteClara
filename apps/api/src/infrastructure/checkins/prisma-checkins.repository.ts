import { Inject, Injectable } from '@nestjs/common';
import {
  CheckinsRepositoryPort,
  StoredCheckinRecord,
  UpsertCheckinRecordInput,
} from '../../modules/checkins/application/ports/checkins-repository.port';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class PrismaCheckinsRepository implements CheckinsRepositoryPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async upsertDailyCheckin(input: UpsertCheckinRecordInput): Promise<StoredCheckinRecord> {
    const row = await this.prisma.dailyCheckin.upsert({
      where: {
        userId_checkinDate: {
          userId: input.userId,
          checkinDate: input.checkinDateUtc,
        },
      },
      update: {
        moodScore: input.moodScore,
        sleepScore: input.sleepScore,
        academicLoadScore: input.academicLoadScore,
        shortNoteEncrypted: input.shortNoteEncrypted,
        encryptionKeyVersion: input.encryptionKeyVersion,
      },
      create: {
        userId: input.userId,
        checkinDate: input.checkinDateUtc,
        moodScore: input.moodScore,
        sleepScore: input.sleepScore,
        academicLoadScore: input.academicLoadScore,
        shortNoteEncrypted: input.shortNoteEncrypted,
        encryptionKeyVersion: input.encryptionKeyVersion,
      },
      select: {
        id: true,
        checkinDate: true,
        moodScore: true,
        sleepScore: true,
        academicLoadScore: true,
        shortNoteEncrypted: true,
        createdAt: true,
      },
    });

    return {
      id: row.id,
      checkinDate: row.checkinDate.toISOString().slice(0, 10),
      moodScore: row.moodScore,
      sleepScore: row.sleepScore,
      academicLoadScore: row.academicLoadScore,
      hasEncryptedNote: row.shortNoteEncrypted !== null,
      createdAt: row.createdAt,
    };
  }

  async listUserCheckinsSince(userId: string, sinceDateUtc: Date): Promise<StoredCheckinRecord[]> {
    const rows = await this.prisma.dailyCheckin.findMany({
      where: {
        userId,
        checkinDate: { gte: sinceDateUtc },
      },
      orderBy: { checkinDate: 'asc' },
      select: {
        id: true,
        checkinDate: true,
        moodScore: true,
        sleepScore: true,
        academicLoadScore: true,
        shortNoteEncrypted: true,
        createdAt: true,
      },
    });

    return rows.map((row) => ({
      id: row.id,
      checkinDate: row.checkinDate.toISOString().slice(0, 10),
      moodScore: row.moodScore,
      sleepScore: row.sleepScore,
      academicLoadScore: row.academicLoadScore,
      hasEncryptedNote: row.shortNoteEncrypted !== null,
      createdAt: row.createdAt,
    }));
  }
}
