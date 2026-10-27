import {
  Injectable,
  Inject,
  ConflictException,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import {
  ContentCategory,
  ContentResourceType,
  ContentVersionStatus,
  ContentReviewDecision,
  UserRole,
  canSubmitForReview,
  canReviewVersion,
  canPublishVersion,
  canArchiveVersion,
  isSelfReview,
  type AuthenticatedUser,
  type ContentLibraryItem,
  type ContentLibraryDetail,
  type PaginatedLibraryResult,
} from "@campusmente/contracts";
import {
  CreateDraftResourceDto,
  CreateContentVersionDto,
  UpdateContentVersionDto,
  SubmitContentReviewDto,
  PublishContentVersionDto,
  ContentLibraryQueryDto,
} from "./dto/content.dto.js";

@Injectable()
export class ContentService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  /**
   * Crea un nuevo recurso lógico con su versión inicial en estado borrador (DRAFT).
   * Criterios RF-CONT-03/CA-01, CA-02 y HU-CONT-01/CA-01.
   */
  async createDraftResource(input: CreateDraftResourceDto, authorId: string) {
    const existing = await this.prisma.contentResource.findUnique({
      where: { slug: input.slug },
    });

    if (existing) {
      throw new ConflictException(
        `Ya existe un recurso registrado con el slug '${input.slug}'.`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const resource = await tx.contentResource.create({
        data: {
          slug: input.slug,
          category: input.category,
          resourceType: input.resourceType,
          currentVersionId: null,
        },
      });

      const version = await tx.contentVersion.create({
        data: {
          contentResourceId: resource.id,
          versionNumber: 1,
          title: input.title,
          summary: input.summary ?? null,
          bodyMarkdown: input.bodyMarkdown,
          sourceReference: input.sourceReference,
          status: ContentVersionStatus.DRAFT,
          createdByUserId: authorId,
        },
      });

      await this.auditService.record({
        action: "CONTENT_DRAFT_CREATED",
        entityType: "ContentResource",
        entityId: resource.id,
        actorId: authorId,
        actorRole: UserRole.PSYCHOLOGIST,
        outcome: "SUCCESS",
        metadata: {
          slug: resource.slug,
          versionNumber: 1,
          versionId: version.id,
        },
      });

      return { resource, version };
    });
  }

  /**
   * Crea una nueva versión secuencial en estado DRAFT para un recurso existente.
   */
  async createDraftVersion(
    resourceId: string,
    input: CreateContentVersionDto,
    authorId: string,
  ) {
    const resource = await this.prisma.contentResource.findUnique({
      where: { id: resourceId },
    });

    if (!resource) {
      throw new NotFoundException("Recurso de contenido no encontrado.");
    }

    const latestVersion = await this.prisma.contentVersion.findFirst({
      where: { contentResourceId: resourceId },
      orderBy: { versionNumber: "desc" },
    });

    const nextVersionNumber = (latestVersion?.versionNumber ?? 0) + 1;

    const version = await this.prisma.contentVersion.create({
      data: {
        contentResourceId: resourceId,
        versionNumber: nextVersionNumber,
        title: input.title,
        summary: input.summary ?? null,
        bodyMarkdown: input.bodyMarkdown,
        sourceReference: input.sourceReference,
        status: ContentVersionStatus.DRAFT,
        createdByUserId: authorId,
      },
    });

    await this.auditService.record({
      action: "CONTENT_DRAFT_CREATED",
      entityType: "ContentVersion",
      entityId: version.id,
      actorId: authorId,
      actorRole: UserRole.PSYCHOLOGIST,
      outcome: "SUCCESS",
      metadata: {
        contentResourceId: resourceId,
        versionNumber: nextVersionNumber,
      },
    });

    return version;
  }

  /**
   * Actualiza el contenido de una versión en borrador.
   * RNF-MOD-05: Si la versión está en PUBLISHED o ARCHIVED, la edición está estrictamente prohibida.
   */
  async updateDraftVersion(
    versionId: string,
    input: UpdateContentVersionDto,
    editorId: string,
  ) {
    const version = await this.prisma.contentVersion.findUnique({
      where: { id: versionId },
    });

    if (!version) {
      throw new NotFoundException("Versión de contenido no encontrada.");
    }

    if (
      version.status === ContentVersionStatus.PUBLISHED ||
      version.status === ContentVersionStatus.ARCHIVED
    ) {
      throw new BadRequestException(
        "Una versión publicada o archivada es inmutable (RNF-MOD-05). Debe crear una nueva versión borrador.",
      );
    }

    const updated = await this.prisma.contentVersion.update({
      where: { id: versionId },
      data: {
        ...(input.title !== undefined && { title: input.title }),
        ...(input.summary !== undefined && { summary: input.summary }),
        ...(input.bodyMarkdown !== undefined && {
          bodyMarkdown: input.bodyMarkdown,
        }),
        ...(input.sourceReference !== undefined && {
          sourceReference: input.sourceReference,
        }),
      },
    });

    await this.auditService.record({
      action: "CONTENT_DRAFT_UPDATED",
      entityType: "ContentVersion",
      entityId: versionId,
      actorId: editorId,
      actorRole: UserRole.PSYCHOLOGIST,
      outcome: "SUCCESS",
      metadata: {
        versionNumber: version.versionNumber,
      },
    });

    return updated;
  }

  /**
   * Consulta una versión de contenido con control de aislamiento para estudiantes.
   * RF-CONT-03/CA-01: Un borrador no es visible al estudiante.
   */
  async getDraftVersion(versionId: string, user: AuthenticatedUser) {
    const version = await this.prisma.contentVersion.findUnique({
      where: { id: versionId },
      include: { resource: true },
    });

    if (!version) {
      throw new NotFoundException("Versión de contenido no encontrada.");
    }

    const isStudent =
      user.role === UserRole.STUDENT ||
      (user.roles &&
        user.roles.includes(UserRole.STUDENT) &&
        !user.roles.includes(UserRole.PSYCHOLOGIST) &&
        !user.roles.includes(UserRole.ADMIN) &&
        !user.roles.includes(UserRole.CLINICAL_REVIEWER));

    if (isStudent && version.status !== ContentVersionStatus.PUBLISHED) {
      throw new ForbiddenException(
        "Los estudiantes no tienen autorización para consultar borradores no publicados (RF-CONT-03/CA-01).",
      );
    }

    return version;
  }

  /**
   * Lista todos los borradores pendientes de revisión o publicación para personal clínico.
   */
  async listDrafts(user: AuthenticatedUser) {
    const isStudent =
      user.role === UserRole.STUDENT ||
      (user.roles &&
        user.roles.includes(UserRole.STUDENT) &&
        !user.roles.includes(UserRole.PSYCHOLOGIST) &&
        !user.roles.includes(UserRole.ADMIN) &&
        !user.roles.includes(UserRole.CLINICAL_REVIEWER));

    if (isStudent) {
      throw new ForbiddenException(
        "Los estudiantes no tienen autorización para listar borradores no publicados (RF-CONT-03/CA-01).",
      );
    }

    return this.prisma.contentVersion.findMany({
      where: {
        status: {
          in: [
            ContentVersionStatus.DRAFT,
            ContentVersionStatus.IN_REVIEW,
            ContentVersionStatus.APPROVED,
          ],
        },
      },
      include: {
        resource: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }

  /**
   * Envía una versión en estado DRAFT o CHANGES_REQUESTED a revisión clínica.
   * Criterio CM-CNT-003.
   */
  async submitForReview(versionId: string, authorId: string) {
    const version = await this.prisma.contentVersion.findUnique({
      where: { id: versionId },
    });

    if (!version) {
      throw new NotFoundException("Versión de contenido no encontrada.");
    }

    if (!canSubmitForReview(version.status as ContentVersionStatus)) {
      throw new BadRequestException(
        "Solo las versiones en estado DRAFT o CHANGES_REQUESTED pueden ser enviadas a revisión.",
      );
    }

    const updated = await this.prisma.contentVersion.update({
      where: { id: versionId },
      data: { status: ContentVersionStatus.IN_REVIEW },
    });

    await this.auditService.record({
      action: "CONTENT_VERSION_SUBMITTED_FOR_REVIEW",
      entityType: "ContentVersion",
      entityId: versionId,
      actorId: authorId,
      actorRole: UserRole.PSYCHOLOGIST,
      outcome: "SUCCESS",
      metadata: {
        versionNumber: version.versionNumber,
        previousStatus: version.status,
      },
    });

    return updated;
  }

  /**
   * Realiza la evaluación clínica por pares de una versión en estado IN_REVIEW.
   * Segregación de roles: Prohíbe autorrevisión del autor.
   * Criterio CM-CNT-003.
   */
  async reviewVersion(
    versionId: string,
    input: SubmitContentReviewDto,
    reviewer: AuthenticatedUser,
  ) {
    const version = await this.prisma.contentVersion.findUnique({
      where: { id: versionId },
    });

    if (!version) {
      throw new NotFoundException("Versión de contenido no encontrada.");
    }

    if (!canReviewVersion(version.status as ContentVersionStatus)) {
      throw new BadRequestException(
        "Solo las versiones en estado IN_REVIEW pueden ser evaluadas.",
      );
    }

    if (isSelfReview(version.createdByUserId, reviewer.id)) {
      throw new BadRequestException(
        "Un autor no puede revisar ni aprobar su propio contenido. Se requiere revisión por pares clínicos.",
      );
    }

    let nextStatus: ContentVersionStatus;
    let approvedBy: string | null = null;

    if (input.decision === ContentReviewDecision.APPROVED) {
      nextStatus = ContentVersionStatus.APPROVED;
      approvedBy = reviewer.id;
    } else if (input.decision === ContentReviewDecision.CHANGES_REQUESTED) {
      nextStatus = ContentVersionStatus.CHANGES_REQUESTED;
    } else {
      nextStatus = ContentVersionStatus.ARCHIVED;
    }

    return this.prisma.$transaction(async (tx) => {
      const review = await tx.contentReview.create({
        data: {
          contentVersionId: versionId,
          reviewerUserId: reviewer.id,
          decision: input.decision,
          comments: input.comments ?? null,
          reviewedAt: new Date(),
        },
      });

      const updatedVersion = await tx.contentVersion.update({
        where: { id: versionId },
        data: {
          status: nextStatus,
          approvedByUserId: approvedBy,
        },
      });

      await this.auditService.record({
        action: "CONTENT_VERSION_REVIEWED",
        entityType: "ContentVersion",
        entityId: versionId,
        actorId: reviewer.id,
        actorRole: UserRole.CLINICAL_REVIEWER,
        outcome: "SUCCESS",
        metadata: {
          versionNumber: version.versionNumber,
          decision: input.decision,
          newStatus: nextStatus,
        },
      });

      return { review, version: updatedVersion };
    });
  }

  /**
   * Consulta el historial inmutable de revisiones de una versión de contenido.
   * Restringido a personal clínico y administradores.
   */
  async getVersionReviews(versionId: string, user: AuthenticatedUser) {
    const version = await this.prisma.contentVersion.findUnique({
      where: { id: versionId },
    });

    if (!version) {
      throw new NotFoundException("Versión de contenido no encontrada.");
    }

    const isStudent =
      user.role === UserRole.STUDENT ||
      (user.roles &&
        user.roles.includes(UserRole.STUDENT) &&
        !user.roles.includes(UserRole.PSYCHOLOGIST) &&
        !user.roles.includes(UserRole.ADMIN) &&
        !user.roles.includes(UserRole.CLINICAL_REVIEWER));

    if (isStudent) {
      throw new ForbiddenException(
        "Los estudiantes no tienen autorización para consultar revisiones clínicas.",
      );
    }

    return this.prisma.contentReview.findMany({
      where: { contentVersionId: versionId },
      include: {
        reviewer: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
      orderBy: { reviewedAt: "desc" },
    });
  }

  /**
   * Publica formalmente una versión en estado APPROVED.
   * Actualiza el puntero currentVersionId del recurso y archiva atómicamente la versión publicada previa.
   * Criterio CM-CNT-004.
   */
  async publishVersion(
    versionId: string,
    publisherId: string,
    options?: PublishContentVersionDto,
  ) {
    const version = await this.prisma.contentVersion.findUnique({
      where: { id: versionId },
      include: { resource: true },
    });

    if (!version) {
      throw new NotFoundException("Versión de contenido no encontrada.");
    }

    if (!canPublishVersion(version.status as ContentVersionStatus)) {
      throw new BadRequestException(
        "Solo las versiones formalmente en estado APPROVED pueden ser publicadas.",
      );
    }

    const now = new Date();
    const validFrom = options?.validFrom ? new Date(options.validFrom) : now;
    const validTo = options?.validTo ? new Date(options.validTo) : null;

    return this.prisma.$transaction(async (tx) => {
      // 1. Archivar atómicamente cualquier versión previamente publicada para este recurso
      const previousPublished = await tx.contentVersion.findMany({
        where: {
          contentResourceId: version.contentResourceId,
          status: ContentVersionStatus.PUBLISHED,
        },
      });

      for (const prev of previousPublished) {
        if (prev.id !== versionId) {
          await tx.contentVersion.update({
            where: { id: prev.id },
            data: {
              status: ContentVersionStatus.ARCHIVED,
              archivedAt: now,
              validTo: now,
            },
          });
        }
      }

      // 2. Transicionar la nueva versión a PUBLISHED con metadatos de vigencia
      const publishedVersion = await tx.contentVersion.update({
        where: { id: versionId },
        data: {
          status: ContentVersionStatus.PUBLISHED,
          publishedAt: now,
          validFrom,
          validTo,
        },
      });

      // 3. Actualizar el recurso lógico apuntando a la versión oficial vigente
      const updatedResource = await tx.contentResource.update({
        where: { id: version.contentResourceId },
        data: {
          currentVersionId: versionId,
        },
      });

      // 4. Registro append-only en auditoría
      await this.auditService.record({
        action: "CONTENT_VERSION_PUBLISHED",
        entityType: "ContentVersion",
        entityId: versionId,
        actorId: publisherId,
        actorRole: UserRole.CLINICAL_REVIEWER,
        outcome: "SUCCESS",
        metadata: {
          contentResourceId: version.contentResourceId,
          versionNumber: version.versionNumber,
          validFrom: validFrom.toISOString(),
          validTo: validTo?.toISOString() ?? null,
        },
      });

      return { version: publishedVersion, resource: updatedResource };
    });
  }

  /**
   * Archiva una versión de contenido existente.
   * Si era la versión oficial activa del recurso, desvincula currentVersionId.
   * Criterio CM-CNT-004.
   */
  async archiveVersion(versionId: string, actorId: string) {
    const version = await this.prisma.contentVersion.findUnique({
      where: { id: versionId },
      include: { resource: true },
    });

    if (!version) {
      throw new NotFoundException("Versión de contenido no encontrada.");
    }

    if (!canArchiveVersion(version.status as ContentVersionStatus)) {
      throw new BadRequestException("La versión ya se encuentra archivada.");
    }

    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const archived = await tx.contentVersion.update({
        where: { id: versionId },
        data: {
          status: ContentVersionStatus.ARCHIVED,
          archivedAt: now,
          validTo: now,
        },
      });

      if (version.resource.currentVersionId === versionId) {
        await tx.contentResource.update({
          where: { id: version.contentResourceId },
          data: {
            currentVersionId: null,
          },
        });
      }

      await this.auditService.record({
        action: "CONTENT_VERSION_ARCHIVED",
        entityType: "ContentVersion",
        entityId: versionId,
        actorId,
        actorRole: UserRole.CLINICAL_REVIEWER,
        outcome: "SUCCESS",
        metadata: {
          contentResourceId: version.contentResourceId,
          versionNumber: version.versionNumber,
          previousStatus: version.status,
        },
      });

      return archived;
    });
  }

  /**
   * Consulta el catálogo público/estudiante de la biblioteca psicoeducativa con filtros y búsqueda.
   * RF-CONT-03/CA-01: Excluye de forma estricta cualquier versión no publicada.
   * Criterio CM-CNT-006.
   */
  async getLibraryCatalog(
    query: ContentLibraryQueryDto,
  ): Promise<PaginatedLibraryResult<ContentLibraryItem>> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.max(1, Math.min(100, query.limit ?? 20));

    const whereClause: any = {
      currentVersionId: { not: null },
    };

    if (query.category) {
      whereClause.category = query.category;
    }

    if (query.resourceType) {
      whereClause.resourceType = query.resourceType;
    }

    if (query.q) {
      const q = query.q.trim();
      whereClause.OR = [
        { slug: { contains: q, mode: "insensitive" } },
        {
          versions: {
            some: {
              status: ContentVersionStatus.PUBLISHED,
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { summary: { contains: q, mode: "insensitive" } },
              ],
            },
          },
        },
      ];
    }

    const [resources, total] = await Promise.all([
      this.prisma.contentResource.findMany({
        where: whereClause,
        include: {
          versions: {
            where: { status: ContentVersionStatus.PUBLISHED },
            orderBy: { versionNumber: "desc" },
            take: 1,
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { updatedAt: "desc" },
      }),
      this.prisma.contentResource.count({
        where: whereClause,
      }),
    ]);

    const items: ContentLibraryItem[] = resources
      .filter(
        (r) =>
          r.versions && r.versions.length > 0 && r.versions[0] !== undefined,
      )
      .map((r) => {
        const v = r.versions[0]!;
        return {
          id: r.id,
          slug: r.slug,
          category: r.category as ContentCategory,
          resourceType: r.resourceType as ContentResourceType,
          currentVersion: {
            id: v.id,
            versionNumber: v.versionNumber,
            title: v.title,
            summary: v.summary,
            sourceReference: v.sourceReference,
            status: v.status as ContentVersionStatus,
            publishedAt: v.publishedAt,
            validFrom: v.validFrom,
            validTo: v.validTo,
          },
        };
      });

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Consulta el detalle completo de un recurso psicoeducativo por su slug URL amigable.
   * RF-CONT-03/CA-01: Exclusivo para recursos con versión oficial PUBLISHED.
   * Criterio CM-CNT-006.
   */
  async getLibraryResourceBySlug(slug: string): Promise<ContentLibraryDetail> {
    const resource = await this.prisma.contentResource.findUnique({
      where: { slug },
      include: {
        versions: {
          where: { status: ContentVersionStatus.PUBLISHED },
          orderBy: { versionNumber: "desc" },
          take: 1,
        },
      },
    });

    const v = resource?.versions?.[0];
    if (!resource || !v) {
      throw new NotFoundException(
        "Recurso psicoeducativo no encontrado o no disponible.",
      );
    }

    return {
      id: resource.id,
      slug: resource.slug,
      category: resource.category as ContentCategory,
      resourceType: resource.resourceType as ContentResourceType,
      version: {
        id: v.id,
        versionNumber: v.versionNumber,
        title: v.title,
        summary: v.summary,
        bodyMarkdown: v.bodyMarkdown,
        sourceReference: v.sourceReference,
        publishedAt: v.publishedAt,
        validFrom: v.validFrom,
        validTo: v.validTo,
      },
    };
  }
}
