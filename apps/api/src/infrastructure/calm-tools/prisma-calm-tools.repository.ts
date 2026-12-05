import type { CalmToolType } from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import {
  CalmToolsRepositoryPort,
  CreateCalmToolSessionRecordInput,
  StoredCalmToolSession,
} from '../../modules/calm-tools/application/ports/calm-tools-repository.port';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class PrismaCalmToolsRepository implements CalmToolsRepositoryPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async verifyScreeningOwnership(screeningId: string, userId: string): Promise<boolean> {
    const found = await this.prisma.screening.findFirst({
      where: { id: screeningId, userId },
      select: { id: true },
    });
    return found !== null;
  }

  async createSession(
    input: CreateCalmToolSessionRecordInput,
  ): Promise<{ id: string; createdAt: Date }> {
    return this.prisma.calmToolSession.create({
      data: {
        userId: input.userId,
        screeningId: input.screeningId,
        toolType: input.toolType,
        preDistressLevel: input.preDistressLevel,
        postDistressLevel: input.postDistressLevel,
        structuredPayloadEncrypted: input.structuredPayloadEncrypted,
        encryptionKeyVersion: input.encryptionKeyVersion,
        completed: input.completed,
        durationSeconds: input.durationSeconds,
      },
      select: {
        id: true,
        createdAt: true,
      },
    });
  }

  async listUserSessions(userId: string, limit: number): Promise<StoredCalmToolSession[]> {
    const rows = await this.prisma.calmToolSession.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        userId: true,
        screeningId: true,
        toolType: true,
        preDistressLevel: true,
        postDistressLevel: true,
        structuredPayloadEncrypted: true,
        completed: true,
        durationSeconds: true,
        createdAt: true,
      },
    });

    return rows.map((row) => ({
      id: row.id,
      userId: row.userId ?? userId,
      screeningId: row.screeningId,
      toolType: row.toolType as CalmToolType,
      preDistressLevel: row.preDistressLevel,
      postDistressLevel: row.postDistressLevel,
      hasEncryptedPayload: row.structuredPayloadEncrypted !== null,
      completed: row.completed,
      durationSeconds: row.durationSeconds,
      createdAt: row.createdAt,
    }));
  }
}
