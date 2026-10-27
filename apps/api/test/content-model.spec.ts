import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  ContentCategory,
  ContentResourceType,
  ContentVersionStatus,
  ContentReviewDecision,
  isVersionVisibleToStudent,
  isVersionEffective,
} from "@campusmente/contracts";
import {
  createContentResourceDtoSchema,
  createContentVersionDtoSchema,
  submitContentReviewDtoSchema,
} from "../src/content/dto/content.dto";

describe("Modelo y Contratos de Contenido Versionado (CM-CNT-001)", () => {
  describe("Mapeo Físico en Prisma DMMF (DOC-09 §10)", () => {
    it("mapea el modelo ContentResource a la tabla content_resources con campos e índices", () => {
      const resource = Prisma.dmmf.datamodel.models.find(
        (m) => m.name === "ContentResource",
      );
      expect(resource).toBeDefined();
      expect(resource?.dbName).toBe("content_resources");

      const slug = resource?.fields.find((f) => f.name === "slug");
      expect(slug).toBeDefined();
      expect(slug?.isUnique).toBe(true);
      expect(slug?.type).toBe("String");

      const category = resource?.fields.find((f) => f.name === "category");
      expect(category).toBeDefined();

      const resourceType = resource?.fields.find(
        (f) => f.name === "resourceType",
      );
      expect(resourceType?.dbName).toBe("resource_type");

      const currentVersionId = resource?.fields.find(
        (f) => f.name === "currentVersionId",
      );
      expect(currentVersionId?.dbName).toBe("current_version_id");

      const versionsRelation = resource?.fields.find(
        (f) => f.name === "versions",
      );
      expect(versionsRelation?.type).toBe("ContentVersion");
      expect(versionsRelation?.isList).toBe(true);
    });

    it("mapea el modelo ContentVersion con fuente obligatoria y unicidad de versión por recurso", () => {
      const version = Prisma.dmmf.datamodel.models.find(
        (m) => m.name === "ContentVersion",
      );
      expect(version).toBeDefined();
      expect(version?.dbName).toBe("content_versions");

      const sourceRef = version?.fields.find(
        (f) => f.name === "sourceReference",
      );
      expect(sourceRef).toBeDefined();
      expect(sourceRef?.dbName).toBe("source_reference");
      expect(sourceRef?.isRequired).toBe(true); // RF-CONT-06/CA-01: Obligatorio

      const bodyMarkdown = version?.fields.find(
        (f) => f.name === "bodyMarkdown",
      );
      expect(bodyMarkdown?.dbName).toBe("body_markdown");

      const status = version?.fields.find((f) => f.name === "status");
      expect(status?.default).toBe("DRAFT");

      const versionNumber = version?.fields.find(
        (f) => f.name === "versionNumber",
      );
      expect(versionNumber?.dbName).toBe("version_number");

      // Constraint único compuesto [contentResourceId, versionNumber]
      const uniqueIndex = version?.uniqueIndexes.find(
        (idx) =>
          idx.fields.includes("contentResourceId") &&
          idx.fields.includes("versionNumber"),
      );
      expect(uniqueIndex).toBeDefined();
    });

    it("mapea el modelo ContentReview a la tabla content_reviews con relaciones foráneas", () => {
      const review = Prisma.dmmf.datamodel.models.find(
        (m) => m.name === "ContentReview",
      );
      expect(review).toBeDefined();
      expect(review?.dbName).toBe("content_reviews");

      const decision = review?.fields.find((f) => f.name === "decision");
      expect(decision).toBeDefined();

      const reviewerRelation = review?.fields.find(
        (f) => f.name === "reviewer",
      );
      expect(reviewerRelation?.type).toBe("User");

      const versionRelation = review?.fields.find((f) => f.name === "version");
      expect(versionRelation?.type).toBe("ContentVersion");
    });

    it("verifica que el modelo User incluye las relaciones inversas de contenido", () => {
      const user = Prisma.dmmf.datamodel.models.find((m) => m.name === "User");
      expect(user).toBeDefined();

      const createdVersions = user?.fields.find(
        (f) => f.name === "createdContentVersions",
      );
      expect(createdVersions?.type).toBe("ContentVersion");
      expect(createdVersions?.isList).toBe(true);

      const approvedVersions = user?.fields.find(
        (f) => f.name === "approvedContentVersions",
      );
      expect(approvedVersions?.type).toBe("ContentVersion");
      expect(approvedVersions?.isList).toBe(true);

      const reviews = user?.fields.find((f) => f.name === "contentReviews");
      expect(reviews?.type).toBe("ContentReview");
      expect(reviews?.isList).toBe(true);
    });
  });

  describe("Validación de DTOs de API con Zod (RF-CONT-03, RF-CONT-06)", () => {
    it("valida la creación de un recurso lógico mediante createContentResourceDtoSchema", () => {
      const valid = createContentResourceDtoSchema.safeParse({
        slug: "guia-manejo-estres-academico",
        category: ContentCategory.STRESS,
        resourceType: ContentResourceType.ARTICLE,
      });
      expect(valid.success).toBe(true);

      const invalidSlug = createContentResourceDtoSchema.safeParse({
        slug: "Guia Invalida!",
        category: ContentCategory.STRESS,
        resourceType: ContentResourceType.ARTICLE,
      });
      expect(invalidSlug.success).toBe(false);
    });

    it("exige fuente bibliográfica/clínica verificable no vacía en createContentVersionDtoSchema (RF-CONT-06/CA-01)", () => {
      const emptySource = createContentVersionDtoSchema.safeParse({
        title: "Pautas para higiene del sueño",
        summary: "Recomendaciones basadas en evidencia para conciliar el sueño",
        bodyMarkdown:
          "## Rutinas antes de dormir\n\n1. Desconectar pantallas...",
        sourceReference: "   ", // Espacios en blanco
      });
      expect(emptySource.success).toBe(false);

      const valid = createContentVersionDtoSchema.safeParse({
        title: "Pautas para higiene del sueño",
        summary: "Recomendaciones basadas en evidencia",
        bodyMarkdown: "## Rutinas antes de dormir...",
        sourceReference:
          "Guía de Práctica Clínica sobre Trastornos del Sueño (MINSA, 2023)",
      });
      expect(valid.success).toBe(true);
    });

    it("valida la revisión clínica exigiendo observaciones ante solicitud de cambios", () => {
      const approved = submitContentReviewDtoSchema.safeParse({
        decision: ContentReviewDecision.APPROVED,
      });
      expect(approved.success).toBe(true);

      const changesRequestedWithoutComments =
        submitContentReviewDtoSchema.safeParse({
          decision: ContentReviewDecision.CHANGES_REQUESTED,
          comments: "",
        });
      expect(changesRequestedWithoutComments.success).toBe(false);

      const changesRequestedWithComments =
        submitContentReviewDtoSchema.safeParse({
          decision: ContentReviewDecision.CHANGES_REQUESTED,
          comments:
            "Actualizar la referencia a la versión 2024 de la guía institucional",
        });
      expect(changesRequestedWithComments.success).toBe(true);
    });
  });

  describe("Criterios de Aceptación de Visibilidad y Vigencia (RF-CONT-03, RF-CONT-06)", () => {
    it("RF-CONT-03/CA-01: un borrador no es visible al estudiante", () => {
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

    it("RF-CONT-06/CA-02: se puede identificar qué versión estuvo vigente en una fecha determinada", () => {
      const versionEneroJunio = {
        validFrom: new Date("2026-01-01T00:00:00Z"),
        validTo: new Date("2026-06-30T23:59:59Z"),
        status: ContentVersionStatus.PUBLISHED,
      };

      expect(
        isVersionEffective(versionEneroJunio, new Date("2026-03-01T10:00:00Z")),
      ).toBe(true);
      expect(
        isVersionEffective(versionEneroJunio, new Date("2026-08-01T10:00:00Z")),
      ).toBe(false);
    });
  });
});
