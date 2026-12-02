import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  InstrumentCode,
  InstrumentCategory,
  InstrumentVersionStatus,
  CANONICAL_PHQ9_INSTRUMENT,
  CANONICAL_GAD7_INSTRUMENT,
  CANONICAL_COMPLEMENTARY_INSTRUMENT,
} from "@campusmente/contracts";
import {
  createInstrumentVersionDtoSchema,
  scaleOptionDtoSchema,
  instrumentItemDtoSchema,
} from "../src/assessment/dto/instrument.dto.js";

describe("Modelo y Contratos de Instrumentos Clínicos (CM-RUL-001)", () => {
  describe("Mapeo Físico en Prisma DMMF (DOC-09 / DOC-22 §5)", () => {
    it("mapea el modelo ClinicalInstrument a la tabla clinical_instruments con campos e índices", () => {
      const instrument = Prisma.dmmf.datamodel.models.find(
        (m) => m.name === "ClinicalInstrument",
      );
      expect(instrument).toBeDefined();
      expect(instrument?.dbName).toBe("clinical_instruments");

      const code = instrument?.fields.find((f) => f.name === "code");
      expect(code).toBeDefined();
      expect(code?.isUnique).toBe(true);
      expect(code?.type).toBe("String");

      const category = instrument?.fields.find((f) => f.name === "category");
      expect(category).toBeDefined();
      expect(category?.type).toBe("String");

      const currentVersionId = instrument?.fields.find(
        (f) => f.name === "currentVersionId",
      );
      expect(currentVersionId?.dbName).toBe("current_version_id");

      const versionsRelation = instrument?.fields.find(
        (f) => f.name === "versions",
      );
      expect(versionsRelation?.type).toBe("InstrumentVersion");
      expect(versionsRelation?.isList).toBe(true);
    });

    it("mapea el modelo InstrumentVersion a la tabla instrument_versions con fuente obligatoria y restricciones", () => {
      const version = Prisma.dmmf.datamodel.models.find(
        (m) => m.name === "InstrumentVersion",
      );
      expect(version).toBeDefined();
      expect(version?.dbName).toBe("instrument_versions");

      const sourceRef = version?.fields.find(
        (f) => f.name === "sourceReference",
      );
      expect(sourceRef).toBeDefined();
      expect(sourceRef?.dbName).toBe("source_reference");
      expect(sourceRef?.isRequired).toBe(true); // RF-CONT-06/CA-01: Obligatorio

      const isDemo = version?.fields.find((f) => f.name === "isDemo");
      expect(isDemo).toBeDefined();
      expect(isDemo?.dbName).toBe("is_demo");
      expect(isDemo?.default).toBe(false);

      const status = version?.fields.find((f) => f.name === "status");
      expect(status?.default).toBe("DRAFT");

      const versionNumber = version?.fields.find(
        (f) => f.name === "versionNumber",
      );
      expect(versionNumber?.dbName).toBe("version_number");

      const items = version?.fields.find((f) => f.name === "items");
      expect(items?.type).toBe("Json");

      const scaleOptions = version?.fields.find(
        (f) => f.name === "scaleOptions",
      );
      expect(scaleOptions?.dbName).toBe("scale_options");
      expect(scaleOptions?.type).toBe("Json");

      // Constraint único compuesto [instrumentId, versionNumber]
      const uniqueIndex = version?.uniqueIndexes.find(
        (idx) =>
          idx.fields.includes("instrumentId") &&
          idx.fields.includes("versionNumber"),
      );
      expect(uniqueIndex).toBeDefined();
    });

    it("mapea relaciones de auditoría e historial en el modelo User", () => {
      const user = Prisma.dmmf.datamodel.models.find((m) => m.name === "User");
      expect(user).toBeDefined();

      const createdVersions = user?.fields.find(
        (f) => f.name === "createdInstrumentVersions",
      );
      expect(createdVersions?.type).toBe("InstrumentVersion");

      const approvedVersions = user?.fields.find(
        (f) => f.name === "approvedInstrumentVersions",
      );
      expect(approvedVersions?.type).toBe("InstrumentVersion");
    });
  });

  describe("Validación de DTOs con Zod (RF-EVAL-02 / RF-EVAL-03 / RF-EVAL-04)", () => {
    it("valida exitosamente el DTO de creación con la definición de PHQ-9", () => {
      const result = createInstrumentVersionDtoSchema.safeParse({
        title: CANONICAL_PHQ9_INSTRUMENT.title,
        description: CANONICAL_PHQ9_INSTRUMENT.description,
        instructions: CANONICAL_PHQ9_INSTRUMENT.instructions,
        referencePeriod: CANONICAL_PHQ9_INSTRUMENT.referencePeriod,
        language: CANONICAL_PHQ9_INSTRUMENT.language,
        sourceReference: CANONICAL_PHQ9_INSTRUMENT.sourceReference,
        isDemo: CANONICAL_PHQ9_INSTRUMENT.isDemo,
        status: InstrumentVersionStatus.APPROVED,
        scaleOptions: CANONICAL_PHQ9_INSTRUMENT.scaleOptions,
        items: CANONICAL_PHQ9_INSTRUMENT.items,
      });

      expect(result.success).toBe(true);
    });

    it("valida exitosamente el DTO de creación con la definición de GAD-7", () => {
      const result = createInstrumentVersionDtoSchema.safeParse({
        title: CANONICAL_GAD7_INSTRUMENT.title,
        description: CANONICAL_GAD7_INSTRUMENT.description,
        instructions: CANONICAL_GAD7_INSTRUMENT.instructions,
        referencePeriod: CANONICAL_GAD7_INSTRUMENT.referencePeriod,
        language: CANONICAL_GAD7_INSTRUMENT.language,
        sourceReference: CANONICAL_GAD7_INSTRUMENT.sourceReference,
        isDemo: CANONICAL_GAD7_INSTRUMENT.isDemo,
        status: InstrumentVersionStatus.APPROVED,
        scaleOptions: CANONICAL_GAD7_INSTRUMENT.scaleOptions,
        items: CANONICAL_GAD7_INSTRUMENT.items,
      });

      expect(result.success).toBe(true);
    });

    it("valida exitosamente el DTO con preguntas complementarias", () => {
      const result = createInstrumentVersionDtoSchema.safeParse({
        title: CANONICAL_COMPLEMENTARY_INSTRUMENT.title,
        description: CANONICAL_COMPLEMENTARY_INSTRUMENT.description,
        instructions: CANONICAL_COMPLEMENTARY_INSTRUMENT.instructions,
        referencePeriod: CANONICAL_COMPLEMENTARY_INSTRUMENT.referencePeriod,
        language: CANONICAL_COMPLEMENTARY_INSTRUMENT.language,
        sourceReference: CANONICAL_COMPLEMENTARY_INSTRUMENT.sourceReference,
        isDemo: false,
        status: InstrumentVersionStatus.APPROVED,
        scaleOptions: CANONICAL_COMPLEMENTARY_INSTRUMENT.scaleOptions,
        items: CANONICAL_COMPLEMENTARY_INSTRUMENT.items,
      });

      expect(result.success).toBe(true);
    });

    it("rechaza versiones con fuente bibliográfica vacía o ausente (RF-CONT-06/CA-01)", () => {
      const result = createInstrumentVersionDtoSchema.safeParse({
        title: "Test Instrument",
        instructions: "Test instructions",
        referencePeriod: "2 semanas",
        sourceReference: "   ",
        scaleOptions: CANONICAL_PHQ9_INSTRUMENT.scaleOptions,
        items: CANONICAL_PHQ9_INSTRUMENT.items,
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(
          result.error.issues.some((i) => i.path.includes("sourceReference")),
        ).toBe(true);
      }
    });

    it("rechaza versiones con ítems desordenados o códigos repetidos", () => {
      const disorderedItems = [
        {
          itemCode: "item_2",
          order: 2,
          questionText: "P2",
          isRequired: true,
          options: [{ value: 0, label: "No" }],
        },
        {
          itemCode: "item_1",
          order: 1,
          questionText: "P1",
          isRequired: true,
          options: [{ value: 0, label: "No" }],
        },
      ];

      const result = createInstrumentVersionDtoSchema.safeParse({
        title: "Instrumento Desordenado",
        instructions: "Instrucciones",
        referencePeriod: "2 semanas",
        sourceReference: "Referencia formal",
        scaleOptions: [{ value: 0, label: "No" }],
        items: disorderedItems,
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes("items"))).toBe(
          true,
        );
      }
    });
  });
});
