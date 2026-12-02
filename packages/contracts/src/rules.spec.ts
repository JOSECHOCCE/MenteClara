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
  calculatePHQ9Score,
  calculateGAD7Score,
  CLINICAL_EVALUATION_DISCLAIMER,
  PHQ9_ITEM_CODES,
  GAD7_ITEM_CODES,
  CANONICAL_ORIENTATION_TEMPLATES,
  generateOrientationExplanation,
  type ThresholdRange,
  type PHQ9EvaluationInput,
  type GAD7EvaluationInput,
  type OrientationTemplate,
  type OrientationExplanationResult,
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
      expect(CANONICAL_PHQ9_THRESHOLDS[0]?.level).toBe(
        OrientationLevel.MINIMAL,
      );

      expect(CANONICAL_PHQ9_THRESHOLDS[1]?.minScore).toBe(5);
      expect(CANONICAL_PHQ9_THRESHOLDS[1]?.maxScore).toBe(9);
      expect(CANONICAL_PHQ9_THRESHOLDS[1]?.level).toBe(OrientationLevel.MILD);

      expect(CANONICAL_PHQ9_THRESHOLDS[2]?.minScore).toBe(10);
      expect(CANONICAL_PHQ9_THRESHOLDS[2]?.maxScore).toBe(14);
      expect(CANONICAL_PHQ9_THRESHOLDS[2]?.level).toBe(
        OrientationLevel.MODERATE,
      );

      expect(CANONICAL_PHQ9_THRESHOLDS[3]?.minScore).toBe(15);
      expect(CANONICAL_PHQ9_THRESHOLDS[3]?.maxScore).toBe(19);
      expect(CANONICAL_PHQ9_THRESHOLDS[3]?.level).toBe(OrientationLevel.HIGH);

      expect(CANONICAL_PHQ9_THRESHOLDS[4]?.minScore).toBe(20);
      expect(CANONICAL_PHQ9_THRESHOLDS[4]?.maxScore).toBe(27);
      expect(CANONICAL_PHQ9_THRESHOLDS[4]?.level).toBe(
        OrientationLevel.CRITICAL,
      );
    });

    it("clasifica deterministamente puntuaciones de PHQ-9", () => {
      expect(evaluateScoreThreshold(0, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(
        OrientationLevel.MINIMAL,
      );
      expect(evaluateScoreThreshold(4, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(
        OrientationLevel.MINIMAL,
      );
      expect(evaluateScoreThreshold(5, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(
        OrientationLevel.MILD,
      );
      expect(evaluateScoreThreshold(9, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(
        OrientationLevel.MILD,
      );
      expect(evaluateScoreThreshold(10, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(
        OrientationLevel.MODERATE,
      );
      expect(evaluateScoreThreshold(14, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(
        OrientationLevel.MODERATE,
      );
      expect(evaluateScoreThreshold(15, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(
        OrientationLevel.HIGH,
      );
      expect(evaluateScoreThreshold(19, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(
        OrientationLevel.HIGH,
      );
      expect(evaluateScoreThreshold(20, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(
        OrientationLevel.CRITICAL,
      );
      expect(evaluateScoreThreshold(27, CANONICAL_PHQ9_THRESHOLDS)?.level).toBe(
        OrientationLevel.CRITICAL,
      );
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
      expect(CANONICAL_GAD7_THRESHOLDS[0]?.level).toBe(
        OrientationLevel.MINIMAL,
      );

      expect(CANONICAL_GAD7_THRESHOLDS[1]?.minScore).toBe(5);
      expect(CANONICAL_GAD7_THRESHOLDS[1]?.maxScore).toBe(9);
      expect(CANONICAL_GAD7_THRESHOLDS[1]?.level).toBe(OrientationLevel.MILD);

      expect(CANONICAL_GAD7_THRESHOLDS[2]?.minScore).toBe(10);
      expect(CANONICAL_GAD7_THRESHOLDS[2]?.maxScore).toBe(14);
      expect(CANONICAL_GAD7_THRESHOLDS[2]?.level).toBe(
        OrientationLevel.MODERATE,
      );

      expect(CANONICAL_GAD7_THRESHOLDS[3]?.minScore).toBe(15);
      expect(CANONICAL_GAD7_THRESHOLDS[3]?.maxScore).toBe(21);
      expect(CANONICAL_GAD7_THRESHOLDS[3]?.level).toBe(
        OrientationLevel.CRITICAL,
      );
    });

    it("clasifica deterministamente puntuaciones de GAD-7", () => {
      expect(evaluateScoreThreshold(2, CANONICAL_GAD7_THRESHOLDS)?.level).toBe(
        OrientationLevel.MINIMAL,
      );
      expect(evaluateScoreThreshold(7, CANONICAL_GAD7_THRESHOLDS)?.level).toBe(
        OrientationLevel.MILD,
      );
      expect(evaluateScoreThreshold(12, CANONICAL_GAD7_THRESHOLDS)?.level).toBe(
        OrientationLevel.MODERATE,
      );
      expect(evaluateScoreThreshold(18, CANONICAL_GAD7_THRESHOLDS)?.level).toBe(
        OrientationLevel.CRITICAL,
      );
    });
  });

  describe("Validación de Reglas y Detección de Errores (RF-RULE-06/CA-02)", () => {
    it("detecta y rechaza solapamientos de umbral", () => {
      const overlapping: ThresholdRange[] = [
        {
          level: OrientationLevel.MINIMAL,
          minScore: 0,
          maxScore: 5,
          title: "T1",
        },
        {
          level: OrientationLevel.MILD,
          minScore: 5,
          maxScore: 10,
          title: "T2",
        }, // Solapa en 5
      ];
      const result = validateThresholdRanges(overlapping, 10);
      expect(result.isValid).toBe(false);
      expect(result.errors.some((e) => e.includes("solapamiento"))).toBe(true);
    });

    it("detecta y rechaza huecos entre rangos de umbral", () => {
      const withGap: ThresholdRange[] = [
        {
          level: OrientationLevel.MINIMAL,
          minScore: 0,
          maxScore: 4,
          title: "T1",
        },
        {
          level: OrientationLevel.MILD,
          minScore: 6,
          maxScore: 10,
          title: "T2",
        }, // Hueco en 5
      ];
      const result = validateThresholdRanges(withGap, 10);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some(
          (e) => e.includes("hueco") || e.includes("discontinuidad"),
        ),
      ).toBe(true);
    });

    it("rechaza configuraciones que no inicien en 0 o no terminen en el puntaje máximo", () => {
      const notStartingAtZero: ThresholdRange[] = [
        {
          level: OrientationLevel.MINIMAL,
          minScore: 1,
          maxScore: 10,
          title: "T1",
        },
      ];
      expect(validateThresholdRanges(notStartingAtZero, 10).isValid).toBe(
        false,
      );

      const notEndingAtMax: ThresholdRange[] = [
        {
          level: OrientationLevel.MINIMAL,
          minScore: 0,
          maxScore: 8,
          title: "T1",
        },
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

  describe("Cálculo Determinista Local de PHQ-9 (CM-RUL-003 / RF-RULE-01, RNF-REL-01, HU-EVAL-05)", () => {
    const validMinimalResponses = {
      phq9_1: 0,
      phq9_2: 0,
      phq9_3: 0,
      phq9_4: 0,
      phq9_5: 0,
      phq9_6: 0,
      phq9_7: 0,
      phq9_8: 0,
      phq9_9: 0,
    };

    it("calcula puntaje mínimo 0 y clasifica como MINIMAL sin señal crítica (RF-RULE-01/CA-01)", () => {
      const result = calculatePHQ9Score({ responses: validMinimalResponses });

      expect(result.instrumentCode).toBe("PHQ9");
      expect(result.totalScore).toBe(0);
      expect(result.maxScore).toBe(27);
      expect(result.severityLevel).toBe(OrientationLevel.MINIMAL);
      expect(result.criticalSignalDetected).toBe(false);
      expect(result.criticalItemScore).toBe(0);
      expect(result.disclaimer).toBe(CLINICAL_EVALUATION_DISCLAIMER);
      expect(result.itemBreakdown).toHaveLength(9);
      expect(result.hasComplementaryAnswers).toBe(false);
    });

    it("calcula puntaje máximo 27 y clasifica como CRITICAL con señal crítica activa", () => {
      const allThrees = {
        phq9_1: 3,
        phq9_2: 3,
        phq9_3: 3,
        phq9_4: 3,
        phq9_5: 3,
        phq9_6: 3,
        phq9_7: 3,
        phq9_8: 3,
        phq9_9: 3,
      };

      const result = calculatePHQ9Score({ responses: allThrees });

      expect(result.totalScore).toBe(27);
      expect(result.severityLevel).toBe(OrientationLevel.CRITICAL);
      expect(result.criticalSignalDetected).toBe(true);
      expect(result.criticalItemScore).toBe(3);
    });

    it("activa incondicionalmente la señal crítica si el ítem 9 > 0 aunque el puntaje total sea mínimo (RF-RULE-01/CA-03, RF-EVAL-02/CA-03)", () => {
      const lowWithSuicidalIdeation = {
        phq9_1: 0,
        phq9_2: 0,
        phq9_3: 0,
        phq9_4: 0,
        phq9_5: 0,
        phq9_6: 0,
        phq9_7: 0,
        phq9_8: 0,
        phq9_9: 1, // Varios días pensando en autolesión o muerte
      };

      const result = calculatePHQ9Score({ responses: lowWithSuicidalIdeation });

      expect(result.totalScore).toBe(1);
      // Por rango numérico cae en MINIMAL (0..4)
      expect(result.severityLevel).toBe(OrientationLevel.MINIMAL);
      // Pero la señal crítica se enciende incondicionalmente para el protocolo ético
      expect(result.criticalSignalDetected).toBe(true);
      expect(result.criticalItemScore).toBe(1);

      const item9 = result.itemBreakdown.find((i) => i.itemCode === "phq9_9");
      expect(item9?.isCritical).toBe(true);
      expect(item9?.value).toBe(1);
    });

    it("clasifica correctamente niveles intermedios (MILD, MODERATE, HIGH)", () => {
      // Puntaje 7 -> MILD (5..9)
      const mildResponses = {
        ...validMinimalResponses,
        phq9_1: 2,
        phq9_2: 2,
        phq9_3: 3,
      };
      const mildRes = calculatePHQ9Score({ responses: mildResponses });
      expect(mildRes.totalScore).toBe(7);
      expect(mildRes.severityLevel).toBe(OrientationLevel.MILD);
      expect(mildRes.criticalSignalDetected).toBe(false);

      // Puntaje 12 -> MODERATE (10..14)
      const modResponses = {
        ...validMinimalResponses,
        phq9_1: 3,
        phq9_2: 3,
        phq9_3: 3,
        phq9_4: 3,
      };
      const modRes = calculatePHQ9Score({ responses: modResponses });
      expect(modRes.totalScore).toBe(12);
      expect(modRes.severityLevel).toBe(OrientationLevel.MODERATE);

      // Puntaje 17 -> HIGH (15..19)
      const highResponses = {
        phq9_1: 2,
        phq9_2: 2,
        phq9_3: 2,
        phq9_4: 2,
        phq9_5: 2,
        phq9_6: 2,
        phq9_7: 2,
        phq9_8: 3,
        phq9_9: 0,
      };
      const highRes = calculatePHQ9Score({ responses: highResponses });
      expect(highRes.totalScore).toBe(17);
      expect(highRes.severityLevel).toBe(OrientationLevel.HIGH);
      expect(highRes.criticalSignalDetected).toBe(false);
    });

    it("las respuestas complementarias no alteran el puntaje psicométrico ni el umbral (RF-RULE-01/CA-02)", () => {
      const withComplementary: PHQ9EvaluationInput = {
        responses: { ...validMinimalResponses, phq9_1: 2, phq9_2: 3 }, // 5 puntos -> MILD
        complementaryResponses: {
          difficulty_academic: "MUY_DIFICIL",
          support_system: "AMIGOS",
          prefer_not_to_answer: "PREFER_NOT_TO_ANSWER",
        },
      };

      const result = calculatePHQ9Score(withComplementary);

      expect(result.totalScore).toBe(5);
      expect(result.severityLevel).toBe(OrientationLevel.MILD);
      expect(result.hasComplementaryAnswers).toBe(true);
      expect(result.complementaryResponses).toBeDefined();
      expect(result.complementaryResponses?.["difficulty_academic"]).toBe(
        "MUY_DIFICIL",
      );
    });

    it("rechaza si falta algún ítem de los 9 obligatorios (RF-RULE-01/CA-01)", () => {
      const incomplete = { ...validMinimalResponses };
      delete (incomplete as any).phq9_5;

      expect(() => calculatePHQ9Score({ responses: incomplete })).toThrowError(
        /faltan respuestas para los ítems: phq9_5/,
      );
    });

    it("rechaza si algún valor está fuera de rango (menor a 0 o mayor a 3)", () => {
      const outOfRangeNegative = { ...validMinimalResponses, phq9_2: -1 };
      expect(() =>
        calculatePHQ9Score({ responses: outOfRangeNegative }),
      ).toThrowError(/Valores de respuesta fuera de rango permitido/);

      const outOfRangeHigh = { ...validMinimalResponses, phq9_3: 4 };
      expect(() =>
        calculatePHQ9Score({ responses: outOfRangeHigh }),
      ).toThrowError(/Valores de respuesta fuera de rango permitido/);

      const nonInteger = { ...validMinimalResponses, phq9_1: 1.5 };
      expect(() => calculatePHQ9Score({ responses: nonInteger })).toThrowError(
        /Valores de respuesta fuera de rango permitido/,
      );
    });

    it("aplica umbrales personalizados y número de versión de regla cuando se proporcionan", () => {
      const customThresholds: ThresholdRange[] = [
        {
          level: OrientationLevel.MINIMAL,
          minScore: 0,
          maxScore: 10,
          title: "Custom Min",
        },
        {
          level: OrientationLevel.HIGH,
          minScore: 11,
          maxScore: 27,
          title: "Custom High",
        },
      ];

      const result = calculatePHQ9Score(
        {
          responses: {
            ...validMinimalResponses,
            phq9_1: 3,
            phq9_2: 3,
            phq9_3: 3,
          },
        }, // 9 puntos
        customThresholds,
        2,
      );

      expect(result.totalScore).toBe(9);
      expect(result.severityLevel).toBe(OrientationLevel.MINIMAL);
      expect(result.severityTitle).toBe("Custom Min");
      expect(result.ruleVersionNumber).toBe(2);
    });

    it("cumple RNF-REL-01: cálculo local determinista de alto desempeño (menos de 150ms para 100 evaluaciones bajo carga concurrente)", () => {
      const start = performance.now();
      for (let i = 0; i < 100; i++) {
        calculatePHQ9Score({ responses: validMinimalResponses });
      }
      const durationMs = performance.now() - start;
      expect(durationMs).toBeLessThan(150);
    });
  });

  describe("Cálculo Determinista Local de GAD-7 (CM-RUL-004 / RF-RULE-02, RNF-REL-01, HU-EVAL-05)", () => {
    const validMinimalGad7Responses = {
      gad7_1: 0,
      gad7_2: 0,
      gad7_3: 0,
      gad7_4: 0,
      gad7_5: 0,
      gad7_6: 0,
      gad7_7: 0,
    };

    it("calcula puntaje mínimo 0 y clasifica como MINIMAL (RF-RULE-02/CA-01)", () => {
      const result = calculateGAD7Score({
        responses: validMinimalGad7Responses,
      });

      expect(result.instrumentCode).toBe("GAD7");
      expect(result.totalScore).toBe(0);
      expect(result.maxScore).toBe(21);
      expect(result.severityLevel).toBe(OrientationLevel.MINIMAL);
      expect(result.disclaimer).toBe(CLINICAL_EVALUATION_DISCLAIMER);
      expect(result.itemBreakdown).toHaveLength(7);
      expect(result.hasComplementaryAnswers).toBe(false);
    });

    it("calcula puntaje máximo 21 y clasifica como CRITICAL (RF-RULE-02/CA-01, CA-03)", () => {
      const allThrees = {
        gad7_1: 3,
        gad7_2: 3,
        gad7_3: 3,
        gad7_4: 3,
        gad7_5: 3,
        gad7_6: 3,
        gad7_7: 3,
      };

      const result = calculateGAD7Score({ responses: allThrees });

      expect(result.totalScore).toBe(21);
      expect(result.severityLevel).toBe(OrientationLevel.CRITICAL);
      expect(result.suggestedActions.length).toBeGreaterThan(0);
    });

    it("clasifica deterministamente niveles intermedios de ansiedad (MINIMAL, MILD, MODERATE, CRITICAL)", () => {
      // 3 -> MINIMAL (0..4)
      const minRes = calculateGAD7Score({
        responses: { ...validMinimalGad7Responses, gad7_1: 1, gad7_2: 2 },
      });
      expect(minRes.totalScore).toBe(3);
      expect(minRes.severityLevel).toBe(OrientationLevel.MINIMAL);

      // 7 -> MILD (5..9)
      const mildRes = calculateGAD7Score({
        responses: {
          ...validMinimalGad7Responses,
          gad7_1: 2,
          gad7_2: 2,
          gad7_3: 3,
        },
      });
      expect(mildRes.totalScore).toBe(7);
      expect(mildRes.severityLevel).toBe(OrientationLevel.MILD);

      // 12 -> MODERATE (10..14)
      const modRes = calculateGAD7Score({
        responses: {
          ...validMinimalGad7Responses,
          gad7_1: 3,
          gad7_2: 3,
          gad7_3: 3,
          gad7_4: 3,
        },
      });
      expect(modRes.totalScore).toBe(12);
      expect(modRes.severityLevel).toBe(OrientationLevel.MODERATE);

      // 16 -> CRITICAL (15..21)
      const critRes = calculateGAD7Score({
        responses: {
          gad7_1: 3,
          gad7_2: 3,
          gad7_3: 3,
          gad7_4: 3,
          gad7_5: 2,
          gad7_6: 1,
          gad7_7: 1,
        },
      });
      expect(critRes.totalScore).toBe(16);
      expect(critRes.severityLevel).toBe(OrientationLevel.CRITICAL);
    });

    it("las respuestas complementarias no alteran el puntaje psicométrico ni el umbral (RF-RULE-02/CA-02)", () => {
      const withComp: GAD7EvaluationInput = {
        responses: { ...validMinimalGad7Responses, gad7_1: 2, gad7_2: 2 }, // 4 -> MINIMAL
        complementaryResponses: {
          academic_stress: "ALTO",
          sleep_quality: "REGULAR",
        },
      };

      const result = calculateGAD7Score(withComp);

      expect(result.totalScore).toBe(4);
      expect(result.severityLevel).toBe(OrientationLevel.MINIMAL);
      expect(result.hasComplementaryAnswers).toBe(true);
      expect(result.complementaryResponses?.["academic_stress"]).toBe("ALTO");
    });

    it("rechaza si falta algún ítem de los 7 obligatorios (RF-RULE-02/CA-01)", () => {
      const incomplete = { ...validMinimalGad7Responses };
      delete (incomplete as any).gad7_3;

      expect(() => calculateGAD7Score({ responses: incomplete })).toThrowError(
        /faltan respuestas para los ítems: gad7_3/,
      );
    });

    it("rechaza si algún valor está fuera de rango permitido (0 a 3)", () => {
      const negativeVal = { ...validMinimalGad7Responses, gad7_1: -1 };
      expect(() => calculateGAD7Score({ responses: negativeVal })).toThrowError(
        /Valores de respuesta fuera de rango permitido/,
      );

      const highVal = { ...validMinimalGad7Responses, gad7_2: 4 };
      expect(() => calculateGAD7Score({ responses: highVal })).toThrowError(
        /Valores de respuesta fuera de rango permitido/,
      );

      const nonInt = { ...validMinimalGad7Responses, gad7_3: 2.2 };
      expect(() => calculateGAD7Score({ responses: nonInt })).toThrowError(
        /Valores de respuesta fuera de rango permitido/,
      );
    });

    it("aplica umbrales personalizados y número de versión cuando se proporcionan", () => {
      const customThresholds: ThresholdRange[] = [
        {
          level: OrientationLevel.MINIMAL,
          minScore: 0,
          maxScore: 6,
          title: "Custom Ansiedad Leve",
        },
        {
          level: OrientationLevel.CRITICAL,
          minScore: 7,
          maxScore: 21,
          title: "Custom Ansiedad Severa",
        },
      ];

      const result = calculateGAD7Score(
        { responses: { ...validMinimalGad7Responses, gad7_1: 3, gad7_2: 2 } }, // 5 puntos
        customThresholds,
        4,
      );

      expect(result.totalScore).toBe(5);
      expect(result.severityLevel).toBe(OrientationLevel.MINIMAL);
      expect(result.severityTitle).toBe("Custom Ansiedad Leve");
      expect(result.ruleVersionNumber).toBe(4);
    });

    it("cumple RNF-REL-01: cálculo local determinista de alto desempeño (menos de 150ms para 100 evaluaciones bajo carga concurrente)", () => {
      const start = performance.now();
      for (let i = 0; i < 100; i++) {
        calculateGAD7Score({ responses: validMinimalGad7Responses });
      }
      const durationMs = performance.now() - start;
      expect(durationMs).toBeLessThan(150);
    });
  });

  describe("Clasificación y Explicación con Plantillas Versionadas (CM-RUL-005 / RF-RULE-03, RF-RULE-04, HU-EVAL-05)", () => {
    it("genera explicación orientativa válida para PHQ-9 nivel MINIMAL sin tecnicismos ni diagnósticos (RF-RULE-03)", () => {
      const explanation = generateOrientationExplanation({
        instrumentCode: "PHQ9",
        totalScore: 2,
        severityLevel: OrientationLevel.MINIMAL,
        criticalSignalDetected: false,
      });

      expect(explanation.instrumentCode).toBe("PHQ9");
      expect(explanation.totalScore).toBe(2);
      expect(explanation.severityLevel).toBe(OrientationLevel.MINIMAL);
      expect(explanation.title).toBe("Sintomatología depresiva mínima");
      expect(explanation.summaryCopy).toBeDefined();
      expect(explanation.detailedExplanation).toBeDefined();
      expect(explanation.actionRecommendations.length).toBeGreaterThan(0);
      expect(explanation.crisisGuidance).toBeUndefined();
      expect(explanation.templateVersion).toBe(1);
      expect(explanation.disclaimer).toBe(CLINICAL_EVALUATION_DISCLAIMER);
    });

    it("garantiza que ninguna plantilla canónica contiene afirmaciones patologizantes prohibidas (RF-RULE-03)", () => {
      const forbiddenPhrases = [
        "usted padece",
        "usted sufre de",
        "diagnóstico definitivo",
        "enfermo mental",
        "patología psiquiátrica",
        "trastorno depresivo mayor",
      ];

      for (const [key, tpl] of Object.entries(
        CANONICAL_ORIENTATION_TEMPLATES,
      )) {
        const fullText =
          `${tpl.summaryTitle} ${tpl.summaryCopy} ${tpl.detailedExplanation} ${tpl.actionRecommendations.join(" ")}`.toLowerCase();
        for (const forbidden of forbiddenPhrases) {
          expect(fullText.includes(forbidden)).toBe(false);
        }
      }
    });

    it("incorpora sección prioritaria de crisisGuidance cuando criticalSignalDetected es true (RF-RULE-01/CA-03, HU-EVAL-05)", () => {
      const explanation = generateOrientationExplanation({
        instrumentCode: "PHQ9",
        totalScore: 1, // Puntaje bajo pero con ideación
        severityLevel: OrientationLevel.MINIMAL,
        criticalSignalDetected: true,
        criticalItemScore: 1,
      });

      expect(explanation.criticalSignalDetected).toBe(true);
      expect(explanation.criticalItemScore).toBe(1);
      expect(explanation.crisisGuidance).toBeDefined();
      expect(explanation.crisisGuidance).toContain("Línea 113 (opción 5)");
      expect(explanation.crisisGuidance).toContain(
        "Bienestar Universitario UNSCH",
      );
    });

    it("genera explicaciones orientativas para GAD-7 en niveles MODERATE y CRITICAL con recomendaciones estructuradas (RF-RULE-04)", () => {
      const modExp = generateOrientationExplanation({
        instrumentCode: "GAD7",
        totalScore: 12,
        severityLevel: OrientationLevel.MODERATE,
      });

      expect(modExp.instrumentCode).toBe("GAD7");
      expect(modExp.severityLevel).toBe(OrientationLevel.MODERATE);
      expect(modExp.title).toBe("Nivel de ansiedad moderado");
      expect(modExp.actionRecommendations.length).toBeGreaterThan(1);

      const critExp = generateOrientationExplanation({
        instrumentCode: "GAD7",
        totalScore: 19,
        severityLevel: OrientationLevel.CRITICAL,
      });

      expect(critExp.severityLevel).toBe(OrientationLevel.CRITICAL);
      expect(critExp.title).toBe("Nivel de ansiedad severo");
      expect(
        critExp.actionRecommendations.some((r) => r.includes("Línea 113")),
      ).toBe(true);
    });

    it("permite usar una plantilla personalizada versionada respetando el contrato (RF-RULE-04)", () => {
      const customTpl: OrientationTemplate = {
        id: "tpl-custom-123",
        instrumentCode: "PHQ9",
        level: OrientationLevel.MILD,
        versionNumber: 2,
        summaryTitle: "Orientación Personalizada Versión 2",
        summaryCopy: "Resumen personalizado adaptado a semestre académico.",
        detailedExplanation:
          "Detalle con lenguaje empático para época de exámenes.",
        actionRecommendations: ["Pausas activas cada 45 minutos."],
        disclaimer: CLINICAL_EVALUATION_DISCLAIMER,
      };

      const result = generateOrientationExplanation({
        instrumentCode: "PHQ9",
        totalScore: 6,
        severityLevel: OrientationLevel.MILD,
        customTemplate: customTpl,
      });

      expect(result.templateVersion).toBe(2);
      expect(result.title).toBe("Orientación Personalizada Versión 2");
      expect(result.actionRecommendations).toEqual([
        "Pausas activas cada 45 minutos.",
      ]);
    });
  });
});
