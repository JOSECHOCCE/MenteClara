import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { ContentService } from "./content.service.js";
import {
  ContentCategory,
  ContentResourceType,
  ContentVersionStatus,
  ContentReviewDecision,
  UserRole,
  type AuthenticatedUser,
} from "@campusmente/contracts";

describe("ContentService (CM-CNT-002 / CM-CNT-003)", () => {
  let service: ContentService;
  let prismaMock: any;
  let auditMock: any;

  const mockPsychologist: AuthenticatedUser = {
    id: "psycho-uuid-1",
    email: "psicologo@unsch.edu.pe",
    role: UserRole.PSYCHOLOGIST,
    roles: [UserRole.PSYCHOLOGIST],
    status: "ACTIVE" as any,
  };

  const mockReviewer: AuthenticatedUser = {
    id: "reviewer-uuid-2",
    email: "revisor.clinico@unsch.edu.pe",
    role: UserRole.CLINICAL_REVIEWER,
    roles: [UserRole.CLINICAL_REVIEWER],
    status: "ACTIVE" as any,
  };

  const mockStudent: AuthenticatedUser = {
    id: "student-uuid-1",
    email: "estudiante@unsch.edu.pe",
    role: UserRole.STUDENT,
    roles: [UserRole.STUDENT],
    status: "ACTIVE" as any,
  };

  beforeEach(() => {
    prismaMock = {
      contentResource: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
      },
      contentVersion: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        findMany: vi.fn(),
      },
      contentReview: {
        create: vi.fn(),
        findMany: vi.fn(),
      },
      $transaction: vi.fn((callback) => callback(prismaMock)),
    };

    auditMock = {
      record: vi.fn().mockResolvedValue({ id: "audit-1" }),
    };

    service = new ContentService(prismaMock, auditMock);
  });

  describe("createDraftResource (RF-CONT-03/CA-02, HU-CONT-01/CA-01)", () => {
    it("crea un nuevo recurso con versión borrador inicial DRAFT y registra autor", async () => {
      prismaMock.contentResource.findUnique.mockResolvedValue(null);
      prismaMock.contentResource.create.mockResolvedValue({
        id: "res-uuid-1",
        slug: "manejo-ansiedad-examenes",
        category: ContentCategory.ANXIETY,
        resourceType: ContentResourceType.ARTICLE,
        currentVersionId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      prismaMock.contentVersion.create.mockResolvedValue({
        id: "ver-uuid-1",
        contentResourceId: "res-uuid-1",
        versionNumber: 1,
        title: "Estrategias de respiración diafragmática",
        summary:
          "Pautas prácticas ante crisis de ansiedad en época de exámenes",
        bodyMarkdown: "## Respiración guiada...",
        sourceReference: "Manual MINSA de Salud Mental Universitaria (2023)",
        status: ContentVersionStatus.DRAFT,
        createdByUserId: mockPsychologist.id,
        createdAt: new Date(),
      });

      const result = await service.createDraftResource(
        {
          slug: "manejo-ansiedad-examenes",
          category: ContentCategory.ANXIETY,
          resourceType: ContentResourceType.ARTICLE,
          title: "Estrategias de respiración diafragmática",
          summary:
            "Pautas prácticas ante crisis de ansiedad en época de exámenes",
          bodyMarkdown: "## Respiración guiada...",
          sourceReference: "Manual MINSA de Salud Mental Universitaria (2023)",
        },
        mockPsychologist.id,
      );

      expect(result.resource.id).toBe("res-uuid-1");
      expect(result.version.status).toBe(ContentVersionStatus.DRAFT);
      expect(result.version.versionNumber).toBe(1);
      expect(result.version.createdByUserId).toBe(mockPsychologist.id);
      expect(auditMock.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "CONTENT_DRAFT_CREATED",
          actorId: mockPsychologist.id,
          entityId: "res-uuid-1",
        }),
      );
    });

    it("rechaza con ConflictException si ya existe un recurso con el mismo slug", async () => {
      prismaMock.contentResource.findUnique.mockResolvedValue({
        id: "existing-res",
        slug: "manejo-ansiedad-examenes",
      });

      await expect(
        service.createDraftResource(
          {
            slug: "manejo-ansiedad-examenes",
            category: ContentCategory.ANXIETY,
            resourceType: ContentResourceType.ARTICLE,
            title: "Cualquier título",
            bodyMarkdown: "Cuerpo...",
            sourceReference: "Fuente...",
          },
          mockPsychologist.id,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe("createDraftVersion", () => {
    it("crea una nueva versión secuencial incremental en estado DRAFT", async () => {
      prismaMock.contentResource.findUnique.mockResolvedValue({
        id: "res-uuid-1",
        slug: "manejo-ansiedad-examenes",
      });

      prismaMock.contentVersion.findFirst.mockResolvedValue({
        versionNumber: 2,
      });

      prismaMock.contentVersion.create.mockResolvedValue({
        id: "ver-uuid-3",
        contentResourceId: "res-uuid-1",
        versionNumber: 3,
        title: "Estrategias de respiración diafragmática v3",
        bodyMarkdown: "Cuerpo actualizado...",
        sourceReference: "Nueva fuente 2024",
        status: ContentVersionStatus.DRAFT,
        createdByUserId: mockPsychologist.id,
      });

      const version = await service.createDraftVersion(
        "res-uuid-1",
        {
          title: "Estrategias de respiración diafragmática v3",
          bodyMarkdown: "Cuerpo actualizado...",
          sourceReference: "Nueva fuente 2024",
        },
        mockPsychologist.id,
      );

      expect(version.versionNumber).toBe(3);
      expect(version.status).toBe(ContentVersionStatus.DRAFT);
      expect(prismaMock.contentVersion.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            versionNumber: 3,
            status: ContentVersionStatus.DRAFT,
          }),
        }),
      );
    });

    it("lanza NotFoundException si el recurso no existe", async () => {
      prismaMock.contentResource.findUnique.mockResolvedValue(null);

      await expect(
        service.createDraftVersion(
          "res-inexistente",
          {
            title: "Título",
            bodyMarkdown: "Cuerpo...",
            sourceReference: "Fuente...",
          },
          mockPsychologist.id,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe("updateDraftVersion (RNF-MOD-05: Inmutabilidad de versiones publicadas)", () => {
    it("permite actualizar campos en una versión en estado DRAFT", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-uuid-1",
        contentResourceId: "res-uuid-1",
        status: ContentVersionStatus.DRAFT,
        title: "Título antiguo",
        bodyMarkdown: "Cuerpo antiguo",
        sourceReference: "Fuente antigua",
      });

      prismaMock.contentVersion.update.mockResolvedValue({
        id: "ver-uuid-1",
        contentResourceId: "res-uuid-1",
        status: ContentVersionStatus.DRAFT,
        title: "Título nuevo y mejorado",
        bodyMarkdown: "Cuerpo nuevo",
        sourceReference: "Fuente nueva",
      });

      const updated = await service.updateDraftVersion(
        "ver-uuid-1",
        {
          title: "Título nuevo y mejorado",
          bodyMarkdown: "Cuerpo nuevo",
          sourceReference: "Fuente nueva",
        },
        mockPsychologist.id,
      );

      expect(updated.title).toBe("Título nuevo y mejorado");
      expect(auditMock.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "CONTENT_DRAFT_UPDATED",
          entityId: "ver-uuid-1",
        }),
      );
    });

    it("prohíbe y rechaza con BadRequestException la edición de una versión PUBLISHED (RNF-MOD-05)", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-uuid-pub",
        contentResourceId: "res-uuid-1",
        status: ContentVersionStatus.PUBLISHED,
        title: "Artículo ya publicado",
      });

      await expect(
        service.updateDraftVersion(
          "ver-uuid-pub",
          {
            title: "Intento de mutar versión publicada",
          },
          mockPsychologist.id,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("prohíbe y rechaza con BadRequestException la edición de una versión ARCHIVED", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-uuid-arch",
        contentResourceId: "res-uuid-1",
        status: ContentVersionStatus.ARCHIVED,
      });

      await expect(
        service.updateDraftVersion(
          "ver-uuid-arch",
          {
            title: "Intento de mutar versión archivada",
          },
          mockPsychologist.id,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe("Restricciones de Acceso a Borradores (RF-CONT-03/CA-01)", () => {
    it("rechaza con ForbiddenException el acceso de rol STUDENT a un borrador", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-uuid-draft",
        status: ContentVersionStatus.DRAFT,
      });

      await expect(
        service.getDraftVersion("ver-uuid-draft", mockStudent),
      ).rejects.toThrow(ForbiddenException);
    });

    it("permite el acceso al borrador si el rol es PSYCHOLOGIST", async () => {
      const mockDraft = {
        id: "ver-uuid-draft",
        status: ContentVersionStatus.DRAFT,
        title: "Borrador interno",
      };
      prismaMock.contentVersion.findUnique.mockResolvedValue(mockDraft);

      const result = await service.getDraftVersion(
        "ver-uuid-draft",
        mockPsychologist,
      );
      expect(result.id).toBe("ver-uuid-draft");
    });
  });

  describe("submitForReview (CM-CNT-003)", () => {
    it("postula a revisión una versión en estado DRAFT cambiando a IN_REVIEW", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-draft-1",
        status: ContentVersionStatus.DRAFT,
        versionNumber: 1,
        createdByUserId: mockPsychologist.id,
      });

      prismaMock.contentVersion.update.mockResolvedValue({
        id: "ver-draft-1",
        status: ContentVersionStatus.IN_REVIEW,
        versionNumber: 1,
      });

      const result = await service.submitForReview(
        "ver-draft-1",
        mockPsychologist.id,
      );

      expect(result.status).toBe(ContentVersionStatus.IN_REVIEW);
      expect(prismaMock.contentVersion.update).toHaveBeenCalledWith({
        where: { id: "ver-draft-1" },
        data: { status: ContentVersionStatus.IN_REVIEW },
      });
      expect(auditMock.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "CONTENT_VERSION_SUBMITTED_FOR_REVIEW",
          entityId: "ver-draft-1",
          actorId: mockPsychologist.id,
        }),
      );
    });

    it("permite postular a revisión una versión en estado CHANGES_REQUESTED", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-changes-1",
        status: ContentVersionStatus.CHANGES_REQUESTED,
        versionNumber: 2,
        createdByUserId: mockPsychologist.id,
      });

      prismaMock.contentVersion.update.mockResolvedValue({
        id: "ver-changes-1",
        status: ContentVersionStatus.IN_REVIEW,
        versionNumber: 2,
      });

      const result = await service.submitForReview(
        "ver-changes-1",
        mockPsychologist.id,
      );
      expect(result.status).toBe(ContentVersionStatus.IN_REVIEW);
    });

    it("rechaza con BadRequestException si la versión ya está en IN_REVIEW o PUBLISHED", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-in-rev",
        status: ContentVersionStatus.IN_REVIEW,
      });

      await expect(
        service.submitForReview("ver-in-rev", mockPsychologist.id),
      ).rejects.toThrow(BadRequestException);
    });

    it("rechaza con NotFoundException si la versión no existe", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue(null);

      await expect(
        service.submitForReview("no-existe", mockPsychologist.id),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe("reviewVersion (CM-CNT-003)", () => {
    it("aprueba versión (APPROVED) por revisor clínico con segregación de autor", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-review-1",
        versionNumber: 1,
        status: ContentVersionStatus.IN_REVIEW,
        createdByUserId: mockPsychologist.id, // Autor es mockPsychologist
      });

      prismaMock.contentReview.create.mockResolvedValue({
        id: "rev-1",
        contentVersionId: "ver-review-1",
        reviewerUserId: mockReviewer.id,
        decision: ContentReviewDecision.APPROVED,
        comments: "Cumple con las guías clínicas institucionales",
        reviewedAt: new Date(),
      });

      prismaMock.contentVersion.update.mockResolvedValue({
        id: "ver-review-1",
        status: ContentVersionStatus.APPROVED,
        approvedByUserId: mockReviewer.id,
      });

      const result = await service.reviewVersion(
        "ver-review-1",
        {
          decision: ContentReviewDecision.APPROVED,
          comments: "Cumple con las guías clínicas institucionales",
        },
        mockReviewer,
      );

      expect(result.version.status).toBe(ContentVersionStatus.APPROVED);
      expect(result.review.decision).toBe(ContentReviewDecision.APPROVED);
      expect(prismaMock.contentReview.create).toHaveBeenCalled();
      expect(prismaMock.contentVersion.update).toHaveBeenCalledWith({
        where: { id: "ver-review-1" },
        data: {
          status: ContentVersionStatus.APPROVED,
          approvedByUserId: mockReviewer.id,
        },
      });
      expect(auditMock.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "CONTENT_VERSION_REVIEWED",
          entityId: "ver-review-1",
          actorId: mockReviewer.id,
        }),
      );
    });

    it("solicita cambios (CHANGES_REQUESTED) transicionando el estado a CHANGES_REQUESTED", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-review-2",
        versionNumber: 1,
        status: ContentVersionStatus.IN_REVIEW,
        createdByUserId: mockPsychologist.id,
      });

      prismaMock.contentReview.create.mockResolvedValue({
        id: "rev-2",
        contentVersionId: "ver-review-2",
        reviewerUserId: mockReviewer.id,
        decision: ContentReviewDecision.CHANGES_REQUESTED,
        comments: "Se requiere ampliar la bibliografía sobre mindfulness",
        reviewedAt: new Date(),
      });

      prismaMock.contentVersion.update.mockResolvedValue({
        id: "ver-review-2",
        status: ContentVersionStatus.CHANGES_REQUESTED,
        approvedByUserId: null,
      });

      const result = await service.reviewVersion(
        "ver-review-2",
        {
          decision: ContentReviewDecision.CHANGES_REQUESTED,
          comments: "Se requiere ampliar la bibliografía sobre mindfulness",
        },
        mockReviewer,
      );

      expect(result.version.status).toBe(
        ContentVersionStatus.CHANGES_REQUESTED,
      );
    });

    it("rechaza versión (REJECTED) transicionando a ARCHIVED", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-review-3",
        versionNumber: 1,
        status: ContentVersionStatus.IN_REVIEW,
        createdByUserId: mockPsychologist.id,
      });

      prismaMock.contentReview.create.mockResolvedValue({
        id: "rev-3",
        contentVersionId: "ver-review-3",
        reviewerUserId: mockReviewer.id,
        decision: ContentReviewDecision.REJECTED,
        comments: "Contenido no alineado con la política institucional",
        reviewedAt: new Date(),
      });

      prismaMock.contentVersion.update.mockResolvedValue({
        id: "ver-review-3",
        status: ContentVersionStatus.ARCHIVED,
        approvedByUserId: null,
      });

      const result = await service.reviewVersion(
        "ver-review-3",
        {
          decision: ContentReviewDecision.REJECTED,
          comments: "Contenido no alineado con la política institucional",
        },
        mockReviewer,
      );

      expect(result.version.status).toBe(ContentVersionStatus.ARCHIVED);
    });

    it("prohíbe la autorrevisión si el revisor es el mismo autor (Peer review obligatorio)", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-self-review",
        versionNumber: 1,
        status: ContentVersionStatus.IN_REVIEW,
        createdByUserId: mockPsychologist.id, // Mismo autor
      });

      await expect(
        service.reviewVersion(
          "ver-self-review",
          {
            decision: ContentReviewDecision.APPROVED,
          },
          mockPsychologist, // Intenta evaluarse a sí mismo
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("rechaza la revisión si la versión no está en estado IN_REVIEW", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-draft-not-in-rev",
        versionNumber: 1,
        status: ContentVersionStatus.DRAFT,
        createdByUserId: mockPsychologist.id,
      });

      await expect(
        service.reviewVersion(
          "ver-draft-not-in-rev",
          {
            decision: ContentReviewDecision.APPROVED,
          },
          mockReviewer,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe("getVersionReviews (CM-CNT-003)", () => {
    it("obtiene el historial de revisiones para personal clínico", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-rev-hist",
      });

      prismaMock.contentReview.findMany.mockResolvedValue([
        {
          id: "rev-1",
          decision: ContentReviewDecision.APPROVED,
          comments: "Aprobado",
          reviewedAt: new Date(),
        },
      ]);

      const reviews = await service.getVersionReviews(
        "ver-rev-hist",
        mockReviewer,
      );
      expect(reviews).toHaveLength(1);
      expect(reviews[0].decision).toBe(ContentReviewDecision.APPROVED);
    });

    it("prohíbe el acceso al historial de revisiones a estudiantes", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-rev-hist",
      });

      await expect(
        service.getVersionReviews("ver-rev-hist", mockStudent),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe("publishVersion (CM-CNT-004)", () => {
    it("publica versión en estado APPROVED, actualiza currentVersionId y archiva versión anterior", async () => {
      const mockResource = {
        id: "res-publish-1",
        slug: "guia-estres-academico",
        currentVersionId: "ver-old-published",
      };

      const mockVersion = {
        id: "ver-new-appr",
        contentResourceId: "res-publish-1",
        versionNumber: 2,
        status: ContentVersionStatus.APPROVED,
        resource: mockResource,
      };

      prismaMock.contentVersion.findUnique.mockResolvedValue(mockVersion);
      prismaMock.contentVersion.findMany.mockResolvedValue([
        {
          id: "ver-old-published",
          contentResourceId: "res-publish-1",
          status: ContentVersionStatus.PUBLISHED,
        },
      ]);

      prismaMock.contentVersion.update.mockImplementation(
        ({ where, data }: any) => ({
          id: where.id,
          ...data,
        }),
      );

      prismaMock.contentResource.update.mockResolvedValue({
        id: "res-publish-1",
        currentVersionId: "ver-new-appr",
      });

      const result = await service.publishVersion(
        "ver-new-appr",
        mockReviewer.id,
        {
          validFrom: new Date("2026-03-01T00:00:00Z"),
        },
      );

      expect(result.version.status).toBe(ContentVersionStatus.PUBLISHED);
      expect(result.resource.currentVersionId).toBe("ver-new-appr");

      // Verificar archivado atómico de versión anterior
      expect(prismaMock.contentVersion.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "ver-old-published" },
          data: expect.objectContaining({
            status: ContentVersionStatus.ARCHIVED,
          }),
        }),
      );

      // Verificar actualización de recurso
      expect(prismaMock.contentResource.update).toHaveBeenCalledWith({
        where: { id: "res-publish-1" },
        data: { currentVersionId: "ver-new-appr" },
      });

      // Verificar auditoría
      expect(auditMock.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "CONTENT_VERSION_PUBLISHED",
          entityId: "ver-new-appr",
        }),
      );
    });

    it("rechaza con BadRequestException si la versión no está en estado APPROVED", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-draft-unapproved",
        status: ContentVersionStatus.DRAFT,
      });

      await expect(
        service.publishVersion("ver-draft-unapproved", mockReviewer.id),
      ).rejects.toThrow(BadRequestException);
    });

    it("rechaza con NotFoundException si la versión no existe", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue(null);

      await expect(
        service.publishVersion("no-existe", mockReviewer.id),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe("archiveVersion (CM-CNT-004)", () => {
    it("archiva versión y desvincula currentVersionId si era la versión activa", async () => {
      const mockResource = {
        id: "res-arch-1",
        currentVersionId: "ver-to-arch",
      };

      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-to-arch",
        contentResourceId: "res-arch-1",
        status: ContentVersionStatus.PUBLISHED,
        resource: mockResource,
      });

      prismaMock.contentVersion.update.mockResolvedValue({
        id: "ver-to-arch",
        status: ContentVersionStatus.ARCHIVED,
      });

      prismaMock.contentResource.update.mockResolvedValue({
        id: "res-arch-1",
        currentVersionId: null,
      });

      const result = await service.archiveVersion(
        "ver-to-arch",
        mockReviewer.id,
      );

      expect(result.status).toBe(ContentVersionStatus.ARCHIVED);
      expect(prismaMock.contentResource.update).toHaveBeenCalledWith({
        where: { id: "res-arch-1" },
        data: { currentVersionId: null },
      });
      expect(auditMock.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "CONTENT_VERSION_ARCHIVED",
          entityId: "ver-to-arch",
        }),
      );
    });

    it("rechaza con BadRequestException si la versión ya está archivada", async () => {
      prismaMock.contentVersion.findUnique.mockResolvedValue({
        id: "ver-already-arch",
        status: ContentVersionStatus.ARCHIVED,
      });

      await expect(
        service.archiveVersion("ver-already-arch", mockReviewer.id),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe("getLibraryCatalog (CM-CNT-006)", () => {
    it("obtiene catálogo paginado de recursos publicados con su versión vigente", async () => {
      const mockResources = [
        {
          id: "res-1",
          slug: "tecnicas-respiracion",
          category: ContentCategory.ANXIETY,
          resourceType: ContentResourceType.ARTICLE,
          currentVersionId: "v-1",
          versions: [
            {
              id: "v-1",
              versionNumber: 1,
              title: "Técnicas de respiración",
              summary: "Guía práctica",
              sourceReference: "MINSA 2024",
              status: ContentVersionStatus.PUBLISHED,
              publishedAt: new Date("2026-01-01"),
              validFrom: new Date("2026-01-01"),
              validTo: null,
            },
          ],
        },
      ];

      prismaMock.contentResource.findMany.mockResolvedValue(mockResources);
      prismaMock.contentResource.count.mockResolvedValue(1);

      const result = await service.getLibraryCatalog({
        category: ContentCategory.ANXIETY,
        page: 1,
        limit: 10,
      });

      expect(result.items).toHaveLength(1);
      expect(result.items[0].slug).toBe("tecnicas-respiracion");
      expect(result.items[0].currentVersion.title).toBe(
        "Técnicas de respiración",
      );
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(10);
    });

    it("aplica filtro de búsqueda por texto libre q", async () => {
      prismaMock.contentResource.findMany.mockResolvedValue([]);
      prismaMock.contentResource.count.mockResolvedValue(0);

      const result = await service.getLibraryCatalog({
        q: "mindfulness",
      });

      expect(result.items).toHaveLength(0);
      expect(prismaMock.contentResource.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({
                slug: { contains: "mindfulness", mode: "insensitive" },
              }),
            ]),
          }),
        }),
      );
    });
  });

  describe("getLibraryResourceBySlug (CM-CNT-006)", () => {
    it("retorna detalle completo con cuerpo Markdown y fuente verificable para slug existente", async () => {
      prismaMock.contentResource.findUnique.mockResolvedValue({
        id: "res-detail-1",
        slug: "higiene-del-sueno",
        category: ContentCategory.SLEEP,
        resourceType: ContentResourceType.ARTICLE,
        versions: [
          {
            id: "ver-detail-1",
            versionNumber: 1,
            title: "Pautas de higiene del sueño",
            summary: "Estrategias para descansar",
            bodyMarkdown: "## Contenido extenso de higiene del sueño...",
            sourceReference: "Guía MINSA de Sueño 2024",
            status: ContentVersionStatus.PUBLISHED,
            publishedAt: new Date(),
            validFrom: new Date(),
            validTo: null,
          },
        ],
      });

      const detail =
        await service.getLibraryResourceBySlug("higiene-del-sueno");

      expect(detail.slug).toBe("higiene-del-sueno");
      expect(detail.version.title).toBe("Pautas de higiene del sueño");
      expect(detail.version.bodyMarkdown).toContain("Contenido extenso");
      expect(detail.version.sourceReference).toBe("Guía MINSA de Sueño 2024");
    });

    it("lanza NotFoundException si el recurso no existe o no tiene versión publicada", async () => {
      prismaMock.contentResource.findUnique.mockResolvedValue(null);

      await expect(
        service.getLibraryResourceBySlug("slug-inexistente"),
      ).rejects.toThrow(NotFoundException);

      prismaMock.contentResource.findUnique.mockResolvedValue({
        id: "res-sin-pub",
        slug: "sin-publicar",
        versions: [], // Sin versión publicada
      });

      await expect(
        service.getLibraryResourceBySlug("sin-publicar"),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
