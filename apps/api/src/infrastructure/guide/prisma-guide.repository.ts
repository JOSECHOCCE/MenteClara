import type {
  GuideStepItem,
  PublicGuideStatusResponse,
  UpdateGuideStatusRequest,
  UpsertGuideStepInput,
} from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { AuditOutcome, type ServiceStatus, type WellnessGuideStep } from '@prisma/client';
import { GuideRepositoryPort } from '../../modules/guide/application/ports/guide-repository.port';
import { PrismaService } from '../database/prisma.service';

function mapGuideStep(row: WellnessGuideStep): GuideStepItem {
  const requiredDocuments = Array.isArray(row.requiredDocuments)
    ? row.requiredDocuments.map((item) => String(item))
    : [];

  return {
    id: row.id,
    stepNumber: row.stepNumber,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    instructionsMd: row.instructionsMd,
    imageKey: row.imageKey,
    imageCdnUrl: row.imageCdnUrl,
    locationHint: row.locationHint,
    requiredDocuments,
    isPublished: row.isPublished,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapServiceStatus(row: ServiceStatus): PublicGuideStatusResponse {
  return {
    isOpenToday: row.isOpenToday,
    attentionHours: row.attentionHours,
    locationName: row.locationName,
    locationReference: row.locationReference,
    announcementBanner: row.announcementBanner,
    emergencyPhoneUnsch: row.emergencyPhoneUnsch,
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class PrismaGuideRepository implements GuideRepositoryPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async findPublishedSteps(): Promise<GuideStepItem[]> {
    const rows = await this.prisma.wellnessGuideStep.findMany({
      where: { isPublished: true },
      orderBy: { stepNumber: 'asc' },
    });
    return rows.map(mapGuideStep);
  }

  async findServiceStatus(): Promise<PublicGuideStatusResponse | null> {
    const row = await this.prisma.serviceStatus.findUnique({ where: { id: 1 } });
    return row ? mapServiceStatus(row) : null;
  }

  async updateServiceStatus(
    actorUserId: string,
    ipHash: string,
    input: UpdateGuideStatusRequest,
  ): Promise<PublicGuideStatusResponse> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.serviceStatus.upsert({
        where: { id: 1 },
        update: {
          isOpenToday: input.isOpenToday,
          attentionHours: input.attentionHours,
          locationName: input.locationName,
          locationReference: input.locationReference,
          announcementBanner: input.announcementBanner ?? null,
          emergencyPhoneUnsch: input.emergencyPhoneUnsch,
          updatedById: actorUserId,
        },
        create: {
          id: 1,
          isOpenToday: input.isOpenToday,
          attentionHours: input.attentionHours,
          locationName: input.locationName,
          locationReference: input.locationReference,
          announcementBanner: input.announcementBanner ?? null,
          emergencyPhoneUnsch: input.emergencyPhoneUnsch,
          updatedById: actorUserId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId,
          actorRole: 'ADMIN',
          action: 'GUIDE_STATUS_UPDATED',
          resourceType: 'GUIDE_STATUS',
          resourceId: '1',
          outcome: AuditOutcome.SUCCESS,
          ipHash,
          metadata: { isOpenToday: updated.isOpenToday },
        },
      });

      return mapServiceStatus(updated);
    });
  }

  async replaceSteps(
    actorUserId: string,
    ipHash: string,
    steps: UpsertGuideStepInput[],
  ): Promise<GuideStepItem[]> {
    const ordered = [...steps].sort((a, b) => a.stepNumber - b.stepNumber);

    return this.prisma.$transaction(async (tx) => {
      await tx.wellnessGuideStep.deleteMany();

      const saved: GuideStepItem[] = [];
      for (const step of ordered) {
        const created = await tx.wellnessGuideStep.create({
          data: {
            stepNumber: step.stepNumber,
            slug: step.slug,
            title: step.title,
            summary: step.summary,
            instructionsMd: step.instructionsMd,
            imageKey: step.imageKey ?? null,
            imageCdnUrl: step.imageCdnUrl ?? null,
            locationHint: step.locationHint ?? null,
            requiredDocuments: step.requiredDocuments,
            isPublished: step.isPublished,
            updatedById: actorUserId,
          },
        });
        saved.push(mapGuideStep(created));
      }

      await tx.auditLog.create({
        data: {
          actorUserId,
          actorRole: 'ADMIN',
          action: 'GUIDE_STEPS_UPDATED',
          resourceType: 'GUIDE_STEPS',
          resourceId: 'guide_steps',
          outcome: AuditOutcome.SUCCESS,
          ipHash,
          metadata: { count: saved.length },
        },
      });

      return saved;
    });
  }

  async appendImageUploadAudit(
    actorUserId: string,
    ipHash: string,
    imageKey: string,
    contentType: string,
    sizeBytes: number,
  ): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        actorUserId,
        actorRole: 'ADMIN',
        action: 'GUIDE_IMAGE_UPLOADED',
        resourceType: 'GUIDE_IMAGE',
        resourceId: imageKey,
        outcome: AuditOutcome.SUCCESS,
        ipHash,
        metadata: { contentType, sizeBytes },
      },
    });
  }
}
