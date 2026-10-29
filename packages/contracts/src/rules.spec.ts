import { describe, it, expect } from "vitest";
import { UserRole } from "./index";
import {
  RuleConfigurationStatus,
  OrientationLevel,
  CANONICAL_PHQ9_THRESHOLDS,
  CANONICAL_GAD7_THRESHOLDS,
  validateThresholdRanges,
  evaluateScoreThreshold,
  canTransitionRuleStatus,
  type ThresholdRange,
} from "./rules";

describe("Contratos de Motor de Reglas Clínicas y Configuraciones (CM-RUL-002)", () => {
  describe("Enums y Estados del Ciclo de Vida (RF-RULE-06 / RNF-MOD-03)", () => {
    it("debe contener los estados canónicos de configuración de reglas", () => {
      expect(RuleConfigurationStatus.DRAFT).toBe("DRAFT");
      expect(RuleConfigurationStatus.IN_REVIEW).toBe("IN_REVIEW");
      expect(RuleConfigurationStatus.APPROVED).toBe("APPROVED");
      expect(RuleConfigurationStatus.PUBLISHED).toBe("PUBLISHED");
      expect(RuleConfigurationStatus.ARCHIVED).toBe("ARCHIVED");
    });
  });

  describe("Umbrales Canónicos PHQ-9 (RF-RULE-06/CA-01, CA-02)", () => {
    it("valida que los umbrales de PHQ-9 cubren de 0 a 27 de forma continua sin huecos ni solapamientos", () => {
      const validation = validateThresholdRanges(CANONICAL_PHQ9_THRESHOLDS, 27);
      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);

      expect(CANONICAL_PHQ9_THRESHOLDS).toHaveLength(5);
      expect(CANONICAL_PHQ9_THRESHOLDS[0]?.minScore).toBe(0);
      expect(CANONICAL_PHQ9_THRESHOLDS[0]?.maxScore).toBe(4);
      expect(CANONICAL_PHQ9_THRESHOLDS[0]?.level).toBe(OrientationLevel.MINIMAL);

      expect(CANONICAL_PHQ9_THRESHOLDS[1]?.minScore).toBe(5);
      expect(CANONICAL_PHQ9_THRESHOLDS[1]?.maxScore).toBe(9);
      expect(CANONICAL_PHQ9_THRESHOLDS[1]?.level).toBe(OrientationLevel.MILD);

      expect(CANONICAL_PHQ9_THRESHOLDS[2]?.minScore).toBe(10);
      expect(CANONICAL_PHQ9_THRESHOLDS[2]?.maxScore).toBe(14);
      expect(CANONICAL_PHQ9_THRESHOLDS[2]?.level).toBe(OrientationLevel.MODERATE);

      expect(CANONICAL_PHQ9_THRESHOLDS[3]?.minScore).toBe(15);
      expect(CANONICAL_PHQ9_THRESHOLDS[3]?.maxScore).toBe(19);
      expect(CANONICAL_PHQ9_THRESHOLDS[3]?.level).toBe(OrientationLevel.HIGH);

      expect(CANONICAL_PHQ9_THRESHOLDS[4]?.minScore).toBe(20);
      expect(CANONICAL_PHQ9_THRESHOLDS[4]?.maxScore).toBe(27);
      expect(CANONICAL_PHQ9_THRESHOLDS[4]?.level).toBe(OrientationLevel.CRITICAL);
    });

    it("clasifica deterministamente puntuaciones de PHQ-9", () => {
      expect(evaluateScoreThreshold(0, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(OrientationLevel.MINIMAL);
      expect(evaluateScoreThreshold(4, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(OrientationLevel.MINIMAL);
      expect(evaluateScoreThreshold(5, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(OrientationLevel.MILD);
      expect(evaluateScoreThreshold(9, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(OrientationLevel.MILD);
      expect(evaluateScoreThreshold(10, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(OrientationLevel.MODERATE);
      expect(evaluateScoreThreshold(14, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(OrientationLevel.MODERATE);
      expect(evaluateScoreThreshold(15, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(OrientationLevel.HIGH);
      expect(evaluateScoreThreshold(19, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(OrientationLevel.HIGH);
      expect(evaluateScoreThreshold(20, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(OrientationLevel.CRITICAL);
      expect(evaluateScoreThreshold(27, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(OrientationLevel.CRITICAL);
    });
  });

  describe("Umbrales Canónicos GAD-7 (RF-RULE-06/CA-01, CA-02)", () => {
    it("valida que los umbrales de GAD-7 cubren de 0 a 21 de forma continua", () => {
      const validation = validateThresholdRanges(CANONICAL_GAD7_THRESHOLDS, 21);
      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);

      expect(CANONICAL_GAD7_THRESHOLDS).toHaveLength(4);
      expect(CANONICAL_GAD7_THRESHOLDS[0]?.minScore).toBe(0);
      expect(CANONICAL_GAD7_THRESHOLDS[0]?.maxScore).toBe(4);
      expect(CANONICAL_GAD7_THRESHOLDS[0]?.level).toBe(OrientationLevel.MINIMAL);

      expect(CANONICAL_GAD7_THRESHOLDS[1]?.minScore).toBe(5);
      expect(CANONICAL_GAD7_THRESHOLDS[1]?.maxScore).toBe(9);
      expect(CANONICAL_GAD7_THRESHOLDS[1]?.level).toBe(OrientationLevel.MILD);

      expect(CANONICAL_GAD7_THRESHOLDS[2]?.minScore).toBe(10);
      expect(CANONICAL_GAD7_THRESHOLDS[2]?.maxScore).toBe(14);
      expect(CANONICAL_GAD7_THRESHOLDS[2]?.level).toBe(OrientationLevel.MODERATE);

      expect(CANONICAL_GAD7_THRESHOLDS[3]?.minScore).toBe(15);
      expect(CANONICAL_GAD7_THRESHOLDS[3]?.maxScore).toBe(21);
      expect(CANONICAL_GAD7_THRESHOLDS[3]?.level).toBe(OrientationLevel.CRITICAL);
    });

    it("clasifica deterministamente puntuaciones de GAD-7", () => {
      expect(evaluateScoreThreshold(2, CANONICAL_GAD7_THRESHOLDS)?.level).toBe(OrientationLevel.MINIMAL);
      expect(evaluateScoreThreshold(7, CANONICAL_GAD7_THRESHOLDS)?.level).toBe(OrientationLevel.MILD);
      expect(evaluateScoreThreshold(12, CANONICAL_GAD7_THRESHOLDS)?.level).toBe(OrientationLevel.MODERATE);
      expect(evaluateScoreThreshold(18, CANONICAL_GAD7_THRESHOLDS)?.level).toBe(OrientationLevel.CRITICAL);
    });
  });

  describe("Validación de Reglas y Detección de Errores (RF-RULE-06/CA-02)", () => {
    it("detecta y rechaza solapamientos de umbral", () => {
      const overlapping: ThresholdRange[] = [
        { level: OrientationLevel.MINIMAL, minScore: 0, maxScore: 5, title: "T1" },
        { level: OrientationLevel.MILD, minScore: 5, maxScore: 10, title: "T2" }, // Solapa en 5
      ];
      const result = validateThresholdRanges(overlapping, 10);
      expect(result.isValid).toBe(false);
      expect(result.errors.some((e) => e.includes("solapamiento"))).toBe(true);
    });

    it("detecta y rechaza huecos entre rangos de umbral", () => {
      const withGap: ThresholdRange[] = [
        { level: OrientationLevel.MINIMAL, minScore: 0, maxScore: 4, title: "T1" },
        { level: OrientationLevel.MILD, minScore: 6, maxScore: 10, title: "T2" }, // Hueco en 5
      ];
      const result = validateThresholdRanges(withGap, 10);
      expect(result.isValid).toBe(false);
      expect(result.errors.some((e) => e.includes("hueco") || e.includes("discontinuidad"))).toBe(true);
    });

    it("rechaza configuraciones que no inicien en 0 o no terminen en el puntaje máximo", () => {
      const notStartingAtZero: ThresholdRange[] = [
        { level: OrientationLevel.MINIMAL, minScore: 1, maxScore: 10, title: "T1" },
      ];
      expect(validateThresholdRanges(notStartingAtZero, 10).isValid).toBe(false);

      const notEndingAtMax: ThresholdRange[] = [
        { level: OrientationLevel.MINIMAL, minScore: 0, maxScore: 8, title: "T1" },
      ];
      expect(validateThresholdRanges(notEndingAtMax, 10).isValid).toBe(false);
    });
  });

  describe("Autorización y Transición de Estados (RF-RULE-06/CA-03 / RNF-MOD-03)", () => {
    it("permite enviar a revisión desde borrador a cualquier profesional autorizado", () => {
      const transition = canTransitionRuleStatus(
        RuleConfigurationStatus.DRAFT,
        RuleConfigurationStatus.IN_REVIEW,
        UserRole.PSYCHOLOGIST,
      );
      expect(transition.allowed).toBe(true);
    });

    it("solo CLINICAL_REVIEWER o ADMIN pueden aprobar una configuración de reglas (RF-RULE-06/CA-03)", () => {
      // Estudiante o psicólogo normal no pueden aprobar reglas clínicas
      const studentApproval = canTransitionRuleStatus(
        RuleConfigurationStatus.IN_REVIEW,
        RuleConfigurationStatus.APPROVED,
        UserRole.STUDENT,
      );
      expect(studentApproval.allowed).toBe(false);

      const psychologistApproval = canTransitionRuleStatus(
        RuleConfigurationStatus.IN_REVIEW,
        RuleConfigurationStatus.APPROVED,
        UserRole.PSYCHOLOGIST,
      );
      expect(psychologistApproval.allowed).toBe(false);

      // Revisor clínico y Admin sí pueden
      const reviewerApproval = canTransitionRuleStatus(
        RuleConfigurationStatus.IN_REVIEW,
        RuleConfigurationStatus.APPROVED,
        UserRole.CLINICAL_REVIEWER,
      );
      expect(reviewerApproval.allowed).toBe(true);

      const adminApproval = canTransitionRuleStatus(
        RuleConfigurationStatus.IN_REVIEW,
        RuleConfigurationStatus.APPROVED,
        UserRole.ADMIN,
      );
      expect(adminApproval.allowed).toBe(true);
    });

    it("prohíbe publicar configuraciones no aprobadas", () => {
      const draftToPublish = canTransitionRuleStatus(
        RuleConfigurationStatus.DRAFT,
        RuleConfigurationStatus.PUBLISHED,
        UserRole.CLINICAL_REVIEWER,
      );
      expect(draftToPublish.allowed).toBe(false);

      const inReviewToPublish = canTransitionRuleStatus(
        RuleConfigurationStatus.IN_REVIEW,
        RuleConfigurationStatus.PUBLISHED,
        UserRole.CLINICAL_REVIEWER,
      );
      expect(inReviewToPublish.allowed).toBe(false);

      // Solo APPROVED puede pasar a PUBLISHED
      const approvedToPublish = canTransitionRuleStatus(
        RuleConfigurationStatus.APPROVED,
        RuleConfigurationStatus.PUBLISHED,
        UserRole.CLINICAL_REVIEWER,
      );
      expect(approvedToPublish.allowed).toBe(true);
    });
  });
});
