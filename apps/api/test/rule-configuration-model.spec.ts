import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  RuleConfigurationStatus,
  OrientationLevel,
  InstrumentCode,
  CANONICAL_PHQ9_THRESHOLDS,
  CANONICAL_GAD7_THRESHOLDS,
} from "@campusmente/contracts";
import {
  createRuleConfigurationDtoSchema,
  updateRuleConfigurationDtoSchema,
  approveRuleConfigurationDtoSchema,
} from "../src/detection/dto/rule-configuration.dto.js";

describe("Modelo y Contratos de Configuraciones de Reglas (CM-RUL-002)", () => {
  describe("Mapeo Físico en Prisma DMMF (DOC-09 / DOC-22 §5)", () => {
    it("mapea el modelo RuleConfiguration a la tabla rule_configurations con campos e índices", () => {
      const config = Prisma.dmmf.datamodel.models.find(
        (m) => m.name === "RuleConfiguration",
      );
      expect(config).toBeDefined();
      expect(config?.dbName).toBe("rule_configurations");

      const instrumentId = config?.fields.find(
        (f) => f.name === "instrumentId",
      );
      expect(instrumentId).toBeDefined();
      expect(instrumentId?.dbName).toBe("instrument_id");

      const versionNumber = config?.fields.find(
        (f) => f.name === "versionNumber",
      );
      expect(versionNumber?.dbName).toBe("version_number");

      const sourceRef = config?.fields.find(
        (f) => f.name === "sourceReference",
      );
      expect(sourceRef).toBeDefined();
      expect(sourceRef?.dbName).toBe("source_reference");
      expect(sourceRef?.isRequired).toBe(true); // RF-CONT-06/CA-01: Obligatorio

      const status = config?.fields.find((f) => f.name === "status");
      expect(status?.default).toBe("DRAFT");

      const thresholds = config?.fields.find((f) => f.name === "thresholds");
      expect(thresholds?.type).toBe("Json");

      // Constraint único compuesto [instrumentId, versionNumber]
      const uniqueIndex = config?.uniqueIndexes.find(
        (idx) =>
          idx.fields.includes("instrumentId") &&
          idx.fields.includes("versionNumber"),
      );
      expect(uniqueIndex).toBeDefined();
    });

    it("mapea relaciones con ClinicalInstrument y User en Prisma DMMF", () => {
      const config = Prisma.dmmf.datamodel.models.find(
        (m) => m.name === "RuleConfiguration",
      );
      expect(config).toBeDefined();

      const instRelation = config?.fields.find((f) => f.name === "instrument");
      expect(instRelation?.type).toBe("ClinicalInstrument");

      const createdByRelation = config?.fields.find(
        (f) => f.name === "createdByUser",
      );
      expect(createdByRelation?.type).toBe("User");

      const approvedByRelation = config?.fields.find(
        (f) => f.name === "approvedByUser",
      );
      expect(approvedByRelation?.type).toBe("User");
    });
  });

  describe("Validación de DTOs con Zod (RF-RULE-06)", () => {
    it("valida DTO de creación con umbrales válidos", () => {
      const result = createRuleConfigurationDtoSchema.safeParse({
        instrumentCode: InstrumentCode.PHQ9,
        title: "Configuración estándar PHQ-9",
        sourceReference: "Kroenke et al. (2001)",
        thresholds: CANONICAL_PHQ9_THRESHOLDS,
      });

      expect(result.success).toBe(true);
    });

    it("rechaza DTO de creación sin fuente bibliográfica (RF-CONT-06)", () => {
      const result = createRuleConfigurationDtoSchema.safeParse({
        instrumentCode: InstrumentCode.PHQ9,
        title: "Sin fuente",
        sourceReference: "   ",
        thresholds: CANONICAL_PHQ9_THRESHOLDS,
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(
          result.error.issues.some((i) => i.path.includes("sourceReference")),
        ).toBe(true);
      }
    });

    it("valida DTO de aprobación con referencia de revisión clínica", () => {
      const result = approveRuleConfigurationDtoSchema.safeParse({
        reviewReference:
          "REV-CLIN-2026-001 (Validación Comité de Salud Mental)",
      });
      expect(result.success).toBe(true);

      const invalidResult = approveRuleConfigurationDtoSchema.safeParse({
        reviewReference: "   ",
      });
      expect(invalidResult.success).toBe(false);
    });
  });
});
