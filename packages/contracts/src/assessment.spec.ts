import { describe, it, expect } from "vitest";
import {
  AssessmentStatus,
  AssessmentType,
  CANONICAL_ASSESSMENT_DISCLAIMER,
  FixedInstrumentBinding,
  validateAssessmentAnswerValue,
  validateAssessmentCompleteness,
  validateOptimisticRevision,
  canDiscardAssessment,
  validateAssessmentDraftIntegrity,
} from "./assessment.js";

describe("Contratos de Evaluación e Instrumentos Clínicos (CM-EVA-001 / RF-EVAL-01, RF-EVAL-06, RF-RULE-07, HU-EVAL-01)", () => {
  describe("Descargo Ético y Legal (RF-EVAL-01/CA-02)", () => {
    it("posee el descargo formal conforme a la Ley N° 30947", () => {
      expect(CANONICAL_ASSESSMENT_DISCLAIMER).toContain("Ley N° 30947");
      expect(CANONICAL_ASSESSMENT_DISCLAIMER).toContain(
        "no constituye un diagnóstico clínico",
      );
      expect(CANONICAL_ASSESSMENT_DISCLAIMER).toContain("orientación");
    });
  });

  describe("Estados de Ciclo de Vida y Tipología", () => {
    it("soporta los estados técnicos requeridos para borradores, envíos y derivación de crisis", () => {
      expect(AssessmentStatus.DRAFT).toBe("DRAFT");
      expect(AssessmentStatus.SUBMITTED).toBe("SUBMITTED");
      expect(AssessmentStatus.PROCESSED).toBe("PROCESSED");
      expect(AssessmentStatus.CRISIS_ROUTED).toBe("CRISIS_ROUTED");
      expect(AssessmentStatus.DISCARDED).toBe("DISCARDED");

      expect(AssessmentType.INITIAL).toBe("INITIAL");
      expect(AssessmentType.FOLLOW_UP).toBe("FOLLOW_UP");
      expect(AssessmentType.DEMO).toBe("DEMO");
    });
  });

  describe("Fijación Inmutable de Versiones (RF-RULE-07/CA-01, CA-02)", () => {
    it("estructura el vínculo fijo de instrumentos y reglas para trazabilidad histórica", () => {
      const binding: FixedInstrumentBinding = {
        instrumentId: "inst-phq9-uuid",
        instrumentCode: "PHQ9",
        instrumentVersionId: "ver-phq9-v1-uuid",
        instrumentVersionNumber: 1,
        ruleConfigurationId: "rule-phq9-v1-uuid",
        ruleVersionNumber: 1,
      };

      expect(binding.instrumentCode).toBe("PHQ9");
      expect(binding.instrumentVersionNumber).toBe(1);
      expect(binding.ruleVersionNumber).toBe(1);
    });
  });

  describe("Validador de Valores de Respuesta (validateAssessmentAnswerValue / RF-EVAL-06/CA-03)", () => {
    it("acepta valores enteros dentro del rango Likert permitido [0..3]", () => {
      for (let val = 0; val <= 3; val++) {
        const result = validateAssessmentAnswerValue("phq9_1", {
          numericValue: val,
        });
        expect(result.valid).toBe(true);
        expect(result.errors).toHaveLength(0);
      }
    });

    it("rechaza números decimales que no sean enteros", () => {
      const result = validateAssessmentAnswerValue("phq9_1", {
        numericValue: 1.5,
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContain(
        "El valor para 'phq9_1' debe ser un número entero.",
      );
    });

    it("rechaza valores fuera del rango permitido [0..3] (RF-EVAL-06/CA-03)", () => {
      const resNeg = validateAssessmentAnswerValue("phq9_1", {
        numericValue: -1,
      });
      expect(resNeg.valid).toBe(false);
      expect(resNeg.errors[0]).toContain(
        "está fuera del rango permitido [0..3]",
      );

      const resHigh = validateAssessmentAnswerValue("phq9_1", {
        numericValue: 4,
      });
      expect(resHigh.valid).toBe(false);
      expect(resHigh.errors[0]).toContain(
        "está fuera del rango permitido [0..3]",
      );
    });

    it("acepta marca voluntaria de no responder (isPreferNotToAnswer) sin valor numérico (HU-EVAL-02)", () => {
      const result = validateAssessmentAnswerValue("comp_q1", {
        isPreferNotToAnswer: true,
      });
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("falla si no se proporciona valor ni opción de no responder", () => {
      const result = validateAssessmentAnswerValue("phq9_1", {});
      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain("Debe proporcionar una opción válida");
    });
  });

  describe("Validador de Completitud de Evaluación (validateAssessmentCompleteness / RF-EVAL-06/CA-01, CA-02)", () => {
    const phq9Items = [
      "phq9_1",
      "phq9_2",
      "phq9_3",
      "phq9_4",
      "phq9_5",
      "phq9_6",
      "phq9_7",
      "phq9_8",
      "phq9_9",
    ];

    it("valida exitosamente cuando todos los ítems obligatorios tienen respuesta", () => {
      const answers: Record<string, any> = {};
      for (const item of phq9Items) {
        answers[item] = { numericValue: 1, isPreferNotToAnswer: false };
      }

      const result = validateAssessmentCompleteness(phq9Items, answers);
      expect(result.complete).toBe(true);
      expect(result.missingItems).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it("detecta ítems faltantes e impide procesar resultado final (RF-EVAL-06/CA-01, CA-02)", () => {
      const partialAnswers: Record<string, any> = {
        phq9_1: { numericValue: 2 },
        phq9_2: { numericValue: 1 },
      };

      const result = validateAssessmentCompleteness(phq9Items, partialAnswers);
      expect(result.complete).toBe(false);
      expect(result.missingItems).toHaveLength(7);
      expect(result.missingItems).toContain("phq9_9");
      expect(result.errors[0]).toContain("faltan respuestas obligatorias");
    });

    it("acepta ítems marcados como preferNotToAnswer como completados sin bloquear", () => {
      const answersWithOptOut: Record<string, any> = {};
      for (let i = 0; i < phq9Items.length - 1; i++) {
        answersWithOptOut[phq9Items[i]] = { numericValue: 0 };
      }
      answersWithOptOut["phq9_9"] = { isPreferNotToAnswer: true };

      const result = validateAssessmentCompleteness(
        phq9Items,
        answersWithOptOut,
      );
      expect(result.complete).toBe(true);
      expect(result.missingItems).toHaveLength(0);
    });
  });

  describe("Concurrencia Optimista de Borrador (validateOptimisticRevision / RF-EVAL-05/CA-02, S2)", () => {
    it("acepta cuando la revisión esperada coincide con la revisión actual", () => {
      const result = validateOptimisticRevision(1, 1);
      expect(result.match).toBe(true);
      expect(result.error).toBeUndefined();

      const resultHigh = validateOptimisticRevision(5, 5);
      expect(resultHigh.match).toBe(true);
      expect(resultHigh.error).toBeUndefined();
    });

    it("rechaza y genera mensaje formal cuando la revisión esperada difiere de la actual (409 Conflict)", () => {
      const resultMismatch = validateOptimisticRevision(2, 1);
      expect(resultMismatch.match).toBe(false);
      expect(resultMismatch.error).toContain(
        "Conflicto de concurrencia optimista",
      );
      expect(resultMismatch.error).toContain(
        "la revisión enviada (1) no coincide con la versión actual en servidor (2)",
      );
      expect(resultMismatch.error).toContain("RF-EVAL-05/CA-02");
    });
  });

  describe("Descarte de Borrador y Control de Ciclo de Vida (canDiscardAssessment / RF-EVAL-08, HU-EVAL-04, S3)", () => {
    it("permite descartar evaluaciones en estado DRAFT", () => {
      const result = canDiscardAssessment(AssessmentStatus.DRAFT);
      expect(result.allowed).toBe(true);
      expect(result.reason).toBeUndefined();
    });

    it("rechaza si la evaluación ya fue descartada previamente", () => {
      const result = canDiscardAssessment(AssessmentStatus.DISCARDED);
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain("ya ha sido descartado previamente");
      expect(result.reason).toContain("RF-EVAL-08");
    });

    it("falla si la evaluación ya fue procesada (PROCESSED) o enviada (SUBMITTED) (S3)", () => {
      const resProcessed = canDiscardAssessment(AssessmentStatus.PROCESSED);
      expect(resProcessed.allowed).toBe(false);
      expect(resProcessed.reason).toContain(
        "No se puede descartar una evaluación en estado 'PROCESSED'",
      );
      expect(resProcessed.reason).toContain("S3");

      const resSubmitted = canDiscardAssessment(AssessmentStatus.SUBMITTED);
      expect(resSubmitted.allowed).toBe(false);
      expect(resSubmitted.reason).toContain(
        "No se puede descartar una evaluación en estado 'SUBMITTED'",
      );

      const resCrisis = canDiscardAssessment(AssessmentStatus.CRISIS_ROUTED);
      expect(resCrisis.allowed).toBe(false);
      expect(resCrisis.reason).toContain(
        "No se puede descartar una evaluación en estado 'CRISIS_ROUTED'",
      );
    });
  });

  describe("Validación Multi-Instrumento de Integridad y Completitud (validateAssessmentDraftIntegrity / CM-EVA-005, S4, HU-EVAL-02)", () => {
    const phq9Items = [
      "phq9_1",
      "phq9_2",
      "phq9_3",
      "phq9_4",
      "phq9_5",
      "phq9_6",
      "phq9_7",
      "phq9_8",
      "phq9_9",
    ];
    const gad7Items = [
      "gad7_1",
      "gad7_2",
      "gad7_3",
      "gad7_4",
      "gad7_5",
      "gad7_6",
      "gad7_7",
    ];
    const compItems = ["comp_academic_stress", "comp_sleep_quality"];

    const baseConfig = [
      {
        instrumentCode: "PHQ9",
        requiredItemCodes: phq9Items,
        isComplementary: false,
        minRange: 0,
        maxRange: 3,
      },
      {
        instrumentCode: "GAD7",
        requiredItemCodes: gad7Items,
        isComplementary: false,
        minRange: 0,
        maxRange: 3,
      },
      {
        instrumentCode: "COMPLEMENTARY",
        requiredItemCodes: compItems,
        isComplementary: true,
        minRange: 0,
        maxRange: 3,
      },
    ];

    it("valida exitosamente cuando todos los instrumentos obligatorios están completos con valores válidos", () => {
      const answers: Record<string, any> = {};
      for (const item of phq9Items) answers[item] = { numericValue: 1 };
      for (const item of gad7Items) answers[item] = { numericValue: 2 };
      for (const item of compItems) answers[item] = { numericValue: 0 };

      const result = validateAssessmentDraftIntegrity(
        "draft-1",
        baseConfig,
        answers,
      );
      expect(result.isComplete).toBe(true);
      expect(result.canSubmit).toBe(true);
      expect(result.missingRequiredItems).toHaveLength(0);
      expect(result.invalidItems).toHaveLength(0);
      expect(result.message).toContain("completa y lista");
    });

    it("detecta ítems faltantes e impide el envío (canSubmit: false) (RF-EVAL-06/CA-01)", () => {
      const partialAnswers: Record<string, any> = {
        phq9_1: { numericValue: 1 },
      };

      const result = validateAssessmentDraftIntegrity(
        "draft-2",
        baseConfig,
        partialAnswers,
      );
      expect(result.isComplete).toBe(false);
      expect(result.canSubmit).toBe(false);
      expect(result.missingRequiredItems.length).toBeGreaterThan(0);
      expect(result.missingRequiredItems).toContain("phq9_9");
      expect(result.missingRequiredItems).toContain("gad7_1");
      expect(result.message).toContain("Faltan respuestas obligatorias");
    });

    it("detecta valores fuera de rango o decimales e invalida canSubmit (RF-EVAL-06/CA-03)", () => {
      const answersWithOutOfRange: Record<string, any> = {};
      for (const item of phq9Items)
        answersWithOutOfRange[item] = { numericValue: 1 };
      for (const item of gad7Items)
        answersWithOutOfRange[item] = { numericValue: 2 };
      // Valor fuera de rango [0..3]
      answersWithOutOfRange["phq9_1"] = { numericValue: 5 };

      const result = validateAssessmentDraftIntegrity(
        "draft-3",
        baseConfig,
        answersWithOutOfRange,
      );
      expect(result.isComplete).toBe(true); // Todos respondidos
      expect(result.canSubmit).toBe(false); // Pero inválido por rango
      expect(result.invalidItems).toHaveLength(1);
      expect(result.invalidItems[0]?.itemCode).toBe("phq9_1");
      expect(result.invalidItems[0]?.error).toContain(
        "está fuera del rango permitido",
      );
      expect(result.message).toContain("respuestas fuera de rango o inválidas");
    });

    it("asegura que prefer-not-to-answer en preguntas complementarias NO bloquea la completitud de instrumentos completos (S4, HU-EVAL-02)", () => {
      const answers: Record<string, any> = {};
      for (const item of phq9Items) answers[item] = { numericValue: 1 };
      for (const item of gad7Items) answers[item] = { numericValue: 2 };
      // Complementario con opción voluntaria de no responder
      answers["comp_academic_stress"] = { isPreferNotToAnswer: true };
      // comp_sleep_quality ni siquiera respondido (opcional)

      const result = validateAssessmentDraftIntegrity(
        "draft-4",
        baseConfig,
        answers,
      );
      expect(result.isComplete).toBe(true);
      expect(result.canSubmit).toBe(true);
      expect(result.hasComplementaryOptOut).toBe(true);
      expect(result.missingRequiredItems).toHaveLength(0);
    });
  });
});
