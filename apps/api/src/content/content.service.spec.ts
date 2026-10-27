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
  UserRole,
  type AuthenticatedUser,
} from "@campusmente/contracts";

describe("ContentService (CM-CNT-002: Crear y editar borradores de recursos)", () => {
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
        findMany: vi.fn(),
      },
      contentVersion: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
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
});
