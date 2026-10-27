import { describe, it, expect } from "vitest";
import {
  ContentCategory,
  ContentResourceType,
  ContentVersionStatus,
  ContentReviewDecision,
  isValidContentSlug,
  validateContentResourceInput,
  validateContentVersionInput,
  validateContentReviewInput,
  isVersionVisibleToStudent,
  isVersionEffective,
  canSubmitForReview,
  canReviewVersion,
  isSelfReview,
  isValidVersionStatusTransition,
  canPublishVersion,
  canArchiveVersion,
  filterPublishedLibraryItems,
} from "./content";

describe("Contratos de Contenido Versionado y Metadatos (CM-CNT-001)", () => {
  describe("Enums de dominio (DOC-09 §10)", () => {
    it("debe contener las categorías canónicas de contenido psicoeducativo", () => {
      expect(ContentCategory.ANXIETY).toBe("ANXIETY");
      expect(ContentCategory.STRESS).toBe("STRESS");
      expect(ContentCategory.SLEEP).toBe("SLEEP");
      expect(ContentCategory.DEPRESSION_INFO).toBe("DEPRESSION_INFO");
      expect(ContentCategory.FIRST_VISIT).toBe("FIRST_VISIT");
      expect(ContentCategory.CRISIS).toBe("CRISIS");
      expect(ContentCategory.SYSTEM_HELP).toBe("SYSTEM_HELP");
    });

    it("debe contener los tipos de recurso psicoeducativo", () => {
      expect(ContentResourceType.ARTICLE).toBe("ARTICLE");
      expect(ContentResourceType.FAQ).toBe("FAQ");
      expect(ContentResourceType.EXERCISE).toBe("EXERCISE");
      expect(ContentResourceType.SIMULATOR_CONTENT).toBe("SIMULATOR_CONTENT");
      expect(ContentResourceType.CRISIS_GUIDANCE).toBe("CRISIS_GUIDANCE");
    });

    it("debe contener los estados de ciclo de vida del contenido", () => {
      expect(ContentVersionStatus.DRAFT).toBe("DRAFT");
      expect(ContentVersionStatus.IN_REVIEW).toBe("IN_REVIEW");
      expect(ContentVersionStatus.APPROVED).toBe("APPROVED");
      expect(ContentVersionStatus.PUBLISHED).toBe("PUBLISHED");
      expect(ContentVersionStatus.ARCHIVED).toBe("ARCHIVED");
    });

    it("debe contener las decisiones clínicas de revisión", () => {
      expect(ContentReviewDecision.APPROVED).toBe("APPROVED");
      expect(ContentReviewDecision.CHANGES_REQUESTED).toBe("CHANGES_REQUESTED");
      expect(ContentReviewDecision.REJECTED).toBe("REJECTED");
    });
  });

  describe("Validación de entradas de dominio (RF-CONT-03, RF-CONT-06)", () => {
    it("valida slug URL limpio con isValidContentSlug", () => {
      expect(isValidContentSlug("manejo-ansiedad-examenes")).toBe(true);
      expect(isValidContentSlug("tecnicas-respiracion-4-7-8")).toBe(true);
      expect(isValidContentSlug("ab")).toBe(false); // muy corto
      expect(isValidContentSlug("Manejo-Ansiedad")).toBe(false); // mayúsculas
      expect(isValidContentSlug("ansiedad examenes")).toBe(false); // espacios
      expect(isValidContentSlug("ansiedad_examenes")).toBe(false); // guion bajo
    });

    it("valida creación de recurso con validateContentResourceInput", () => {
      const valid = validateContentResourceInput({
        slug: "manejo-ansiedad-examenes",
        category: ContentCategory.ANXIETY,
        resourceType: ContentResourceType.ARTICLE,
      });
      expect(valid.valid).toBe(true);
      expect(valid.errors).toHaveLength(0);

      const invalid = validateContentResourceInput({
        slug: "Slug Invalido!",
        category: "NO_EXISTE" as unknown as ContentCategory,
        resourceType: ContentResourceType.ARTICLE,
      });
      expect(invalid.valid).toBe(false);
      expect(invalid.errors.length).toBeGreaterThanOrEqual(2);
    });

    it("exige obligatoriamente fuente verificable (sourceReference) en la versión (RF-CONT-06/CA-01)", () => {
      const withoutSource = validateContentVersionInput({
        contentResourceId: "11111111-1111-1111-1111-111111111111",
        title: "Técnicas de respiración diafragmática",
        summary: "Guía paso a paso para reducir la activación fisiológica",
        bodyMarkdown: "## Respiración en cuatro tiempos\n\nInhala en 4...",
        sourceReference: "", // VACÍA
      });
      expect(withoutSource.valid).toBe(false);
      expect(
        withoutSource.errors.some((e) => e.includes("fuente bibliográfica")),
      ).toBe(true);

      const withWhitespace = validateContentVersionInput({
        contentResourceId: "11111111-1111-1111-1111-111111111111",
        title: "Técnicas de respiración diafragmática",
        bodyMarkdown: "Inhala en 4...",
        sourceReference: "   ", // SOLO ESPACIOS
      });
      expect(withWhitespace.valid).toBe(false);

      const valid = validateContentVersionInput({
        contentResourceId: "11111111-1111-1111-1111-111111111111",
        title: "Técnicas de respiración diafragmática",
        summary: "Guía paso a paso",
        bodyMarkdown: "Inhala en 4...",
        sourceReference:
          "Manual MINSA de Intervenciones Breves en Salud Mental Universitaria (2024)",
      });
      expect(valid.valid).toBe(true);
      expect(valid.errors).toHaveLength(0);
    });

    it("rechaza títulos vacíos o que superen los 250 caracteres", () => {
      const tooLong = validateContentVersionInput({
        contentResourceId: "11111111-1111-1111-1111-111111111111",
        title: "a".repeat(251),
        bodyMarkdown: "Contenido...",
        sourceReference: "Fuente clínica",
      });
      expect(tooLong.valid).toBe(false);
      expect(tooLong.errors.some((e) => e.includes("250 caracteres"))).toBe(
        true,
      );

      const emptyTitle = validateContentVersionInput({
        contentResourceId: "11111111-1111-1111-1111-111111111111",
        title: "   ",
        bodyMarkdown: "Contenido...",
        sourceReference: "Fuente clínica",
      });
      expect(emptyTitle.valid).toBe(false);
    });

    it("exige comentarios si la revisión solicita cambios o es rechazada", () => {
      const approvedNoComments = validateContentReviewInput({
        decision: ContentReviewDecision.APPROVED,
      });
      expect(approvedNoComments.valid).toBe(true);

      const rejectedNoComments = validateContentReviewInput({
        decision: ContentReviewDecision.CHANGES_REQUESTED,
        comments: "",
      });
      expect(rejectedNoComments.valid).toBe(false);
      expect(
        rejectedNoComments.errors.some((e) => e.includes("comentarios")),
      ).toBe(true);

      const rejectedWithComments = validateContentReviewInput({
        decision: ContentReviewDecision.CHANGES_REQUESTED,
        comments:
          "Se requiere citar la guía de práctica clínica vigente del MINSA",
      });
      expect(rejectedWithComments.valid).toBe(true);
    });
  });

  describe("Reglas de negocio puras (RF-CONT-03, RF-CONT-06)", () => {
    it("isVersionVisibleToStudent garantiza que un borrador NO es visible al estudiante (RF-CONT-03/CA-01)", () => {
      expect(isVersionVisibleToStudent(ContentVersionStatus.DRAFT)).toBe(false);
      expect(isVersionVisibleToStudent(ContentVersionStatus.IN_REVIEW)).toBe(
        false,
      );
      expect(isVersionVisibleToStudent(ContentVersionStatus.APPROVED)).toBe(
        false,
      );
      expect(isVersionVisibleToStudent(ContentVersionStatus.ARCHIVED)).toBe(
        false,
      );
      expect(isVersionVisibleToStudent(ContentVersionStatus.PUBLISHED)).toBe(
        true,
      );
    });

    it("isVersionEffective evalúa vigencia histórica con precisión de fecha (RF-CONT-06/CA-02)", () => {
      const version = {
        validFrom: new Date("2026-01-01T00:00:00Z"),
        validTo: new Date("2026-06-30T23:59:59Z"),
        status: ContentVersionStatus.PUBLISHED,
      };

      // Dentro del rango
      expect(
        isVersionEffective(version, new Date("2026-03-15T12:00:00Z")),
      ).toBe(true);
      // Antes del inicio
      expect(
        isVersionEffective(version, new Date("2025-12-31T23:59:59Z")),
      ).toBe(false);
      // Después del fin
      expect(
        isVersionEffective(version, new Date("2026-07-01T00:00:00Z")),
      ).toBe(false);
      // Sin fecha de fin establecida (vigente indefinidamente)
      const openEnded = {
        validFrom: new Date("2026-01-01T00:00:00Z"),
        validTo: null,
        status: ContentVersionStatus.PUBLISHED,
      };
      expect(
        isVersionEffective(openEnded, new Date("2026-10-27T00:00:00Z")),
      ).toBe(true);

      // Si no está publicada, nunca está vigente
      const draft = {
        validFrom: new Date("2026-01-01T00:00:00Z"),
        validTo: null,
        status: ContentVersionStatus.DRAFT,
      };
      expect(isVersionEffective(draft, new Date("2026-03-15T12:00:00Z"))).toBe(
        false,
      );
    });
  });

  describe("Transiciones y Reglas de Revisión Clínica (CM-CNT-003)", () => {
    it("canSubmitForReview solo permite postular DRAFT y CHANGES_REQUESTED", () => {
      expect(canSubmitForReview(ContentVersionStatus.DRAFT)).toBe(true);
      expect(canSubmitForReview(ContentVersionStatus.CHANGES_REQUESTED)).toBe(
        true,
      );
      expect(canSubmitForReview(ContentVersionStatus.IN_REVIEW)).toBe(false);
      expect(canSubmitForReview(ContentVersionStatus.APPROVED)).toBe(false);
      expect(canSubmitForReview(ContentVersionStatus.PUBLISHED)).toBe(false);
      expect(canSubmitForReview(ContentVersionStatus.ARCHIVED)).toBe(false);
    });

    it("canReviewVersion solo permite evaluar versiones en estado IN_REVIEW", () => {
      expect(canReviewVersion(ContentVersionStatus.IN_REVIEW)).toBe(true);
      expect(canReviewVersion(ContentVersionStatus.DRAFT)).toBe(false);
      expect(canReviewVersion(ContentVersionStatus.CHANGES_REQUESTED)).toBe(
        false,
      );
      expect(canReviewVersion(ContentVersionStatus.APPROVED)).toBe(false);
      expect(canReviewVersion(ContentVersionStatus.PUBLISHED)).toBe(false);
      expect(canReviewVersion(ContentVersionStatus.ARCHIVED)).toBe(false);
    });

    it("isSelfReview detecta intento de auto-aprobación del autor", () => {
      expect(isSelfReview("user-1", "user-1")).toBe(true);
      expect(isSelfReview("user-1", "user-2")).toBe(false);
      expect(isSelfReview("", "user-2")).toBe(false);
    });

    it("isValidVersionStatusTransition valida el flujo formal del ciclo de vida", () => {
      // DRAFT -> IN_REVIEW
      expect(
        isValidVersionStatusTransition(
          ContentVersionStatus.DRAFT,
          ContentVersionStatus.IN_REVIEW,
        ),
      ).toBe(true);
      expect(
        isValidVersionStatusTransition(
          ContentVersionStatus.DRAFT,
          ContentVersionStatus.PUBLISHED,
        ),
      ).toBe(false);

      // CHANGES_REQUESTED -> IN_REVIEW
      expect(
        isValidVersionStatusTransition(
          ContentVersionStatus.CHANGES_REQUESTED,
          ContentVersionStatus.IN_REVIEW,
        ),
      ).toBe(true);

      // IN_REVIEW -> APPROVED, CHANGES_REQUESTED, ARCHIVED
      expect(
        isValidVersionStatusTransition(
          ContentVersionStatus.IN_REVIEW,
          ContentVersionStatus.APPROVED,
        ),
      ).toBe(true);
      expect(
        isValidVersionStatusTransition(
          ContentVersionStatus.IN_REVIEW,
          ContentVersionStatus.CHANGES_REQUESTED,
        ),
      ).toBe(true);
      expect(
        isValidVersionStatusTransition(
          ContentVersionStatus.IN_REVIEW,
          ContentVersionStatus.ARCHIVED,
        ),
      ).toBe(true);
      expect(
        isValidVersionStatusTransition(
          ContentVersionStatus.IN_REVIEW,
          ContentVersionStatus.PUBLISHED,
        ),
      ).toBe(false); // No se publica directo sin aprobación previa

      // APPROVED -> PUBLISHED
      expect(
        isValidVersionStatusTransition(
          ContentVersionStatus.APPROVED,
          ContentVersionStatus.PUBLISHED,
        ),
      ).toBe(true);

      // PUBLISHED -> ARCHIVED
      expect(
        isValidVersionStatusTransition(
          ContentVersionStatus.PUBLISHED,
          ContentVersionStatus.ARCHIVED,
        ),
      ).toBe(true);

      // ARCHIVED es estado terminal
      expect(
        isValidVersionStatusTransition(
          ContentVersionStatus.ARCHIVED,
          ContentVersionStatus.DRAFT,
        ),
      ).toBe(false);
    });
  });

  describe("Publicación, Reemplazo y Archivado (CM-CNT-004)", () => {
    it("canPublishVersion solo permite publicar versiones previamente en estado APPROVED", () => {
      expect(canPublishVersion(ContentVersionStatus.APPROVED)).toBe(true);
      expect(canPublishVersion(ContentVersionStatus.DRAFT)).toBe(false);
      expect(canPublishVersion(ContentVersionStatus.IN_REVIEW)).toBe(false);
      expect(canPublishVersion(ContentVersionStatus.CHANGES_REQUESTED)).toBe(
        false,
      );
      expect(canPublishVersion(ContentVersionStatus.PUBLISHED)).toBe(false);
      expect(canPublishVersion(ContentVersionStatus.ARCHIVED)).toBe(false);
    });

    it("canArchiveVersion permite archivar cualquier versión que no esté ya archivada", () => {
      expect(canArchiveVersion(ContentVersionStatus.PUBLISHED)).toBe(true);
      expect(canArchiveVersion(ContentVersionStatus.APPROVED)).toBe(true);
      expect(canArchiveVersion(ContentVersionStatus.IN_REVIEW)).toBe(true);
      expect(canArchiveVersion(ContentVersionStatus.DRAFT)).toBe(true);
      expect(canArchiveVersion(ContentVersionStatus.CHANGES_REQUESTED)).toBe(
        true,
      );
      expect(canArchiveVersion(ContentVersionStatus.ARCHIVED)).toBe(false);
    });
  });

  describe("Consulta de Biblioteca con Filtros y Búsqueda (CM-CNT-006)", () => {
    const mockLibrary = [
      {
        id: "res-1",
        slug: "tecnicas-respiracion-diafragmatica",
        category: ContentCategory.ANXIETY,
        resourceType: ContentResourceType.ARTICLE,
        currentVersion: {
          id: "v-1",
          versionNumber: 1,
          title: "Técnicas de respiración diafragmática para la calma",
          summary: "Ejercicios prácticos de respiración",
          sourceReference: "MINSA 2024",
          status: ContentVersionStatus.PUBLISHED,
        },
      },
      {
        id: "res-2",
        slug: "higiene-sueno-universitarios",
        category: ContentCategory.SLEEP,
        resourceType: ContentResourceType.ARTICLE,
        currentVersion: {
          id: "v-2",
          versionNumber: 2,
          title: "Pautas de higiene del sueño para universitarios",
          summary: "Estrategias para un descanso reparador",
          sourceReference: "OMS 2024",
          status: ContentVersionStatus.PUBLISHED,
        },
      },
      {
        id: "res-3",
        slug: "guia-borrador-no-publicada",
        category: ContentCategory.STRESS,
        resourceType: ContentResourceType.ARTICLE,
        currentVersion: {
          id: "v-3",
          versionNumber: 1,
          title: "Borrador de manejo del estrés",
          summary: "En revisión",
          sourceReference: "Borrador",
          status: ContentVersionStatus.DRAFT, // NO PUBLISHED
        },
      },
      {
        id: "res-4",
        slug: "simulador-ansiedad-examenes",
        category: ContentCategory.ANXIETY,
        resourceType: ContentResourceType.SIMULATOR_CONTENT,
        currentVersion: {
          id: "v-4",
          versionNumber: 1,
          title: "Simulador de afrontamiento ante exámenes",
          summary: "Simulación interactiva paso a paso",
          sourceReference: "UNSCH 2024",
          status: ContentVersionStatus.PUBLISHED,
        },
      },
    ];

    it("excluye de forma estricta recursos en borrador o no publicados (RF-CONT-03/CA-01)", () => {
      const result = filterPublishedLibraryItems(mockLibrary as any, {});
      expect(result.total).toBe(3);
      expect(result.items.some((i: any) => i.id === "res-3")).toBe(false);
    });

    it("filtra por categoría temática", () => {
      const result = filterPublishedLibraryItems(mockLibrary as any, {
        category: ContentCategory.SLEEP,
      });
      expect(result.total).toBe(1);
      expect(result.items[0].id).toBe("res-2");
    });

    it("filtra por tipo de recurso", () => {
      const result = filterPublishedLibraryItems(mockLibrary as any, {
        resourceType: ContentResourceType.SIMULATOR_CONTENT,
      });
      expect(result.total).toBe(1);
      expect(result.items[0].id).toBe("res-4");
    });

    it("busca por texto libre (q) en título o resumen", () => {
      const result = filterPublishedLibraryItems(mockLibrary as any, {
        q: "respiración",
      });
      expect(result.total).toBe(1);
      expect(result.items[0].id).toBe("res-1");
    });

    it("aplica paginación determinista (page, limit)", () => {
      const page1 = filterPublishedLibraryItems(mockLibrary as any, {
        page: 1,
        limit: 2,
      });
      expect(page1.items).toHaveLength(2);
      expect(page1.total).toBe(3);
      expect(page1.totalPages).toBe(2);

      const page2 = filterPublishedLibraryItems(mockLibrary as any, {
        page: 2,
        limit: 2,
      });
      expect(page2.items).toHaveLength(1);
      expect(page2.items[0].id).toBe("res-4");
    });
  });
});
