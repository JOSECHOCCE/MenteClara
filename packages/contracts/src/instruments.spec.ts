import { describe, it, expect } from "vitest";
import {
  InstrumentCode,
  InstrumentCategory,
  InstrumentVersionStatus,
  CANONICAL_PHQ9_INSTRUMENT,
  CANONICAL_GAD7_INSTRUMENT,
  CANONICAL_COMPLEMENTARY_INSTRUMENT,
  isValidInstrumentResponse,
  detectCriticalSignalItem,
  isInstrumentVersionEffective,
  validateInstrumentItemsOrder,
  hasUniqueItemCodes,
} from "./instruments";

describe("Contratos de Catálogo y Versiones de Instrumentos Clínicos (CM-RUL-001)", () => {
  describe("Enums de Instrumentos Clínicos (RF-EVAL-02 / RF-EVAL-03 / RF-EVAL-04)", () => {
    it("debe contener los códigos canónicos de instrumentos", () => {
      expect(InstrumentCode.PHQ9).toBe("PHQ9");
      expect(InstrumentCode.GAD7).toBe("GAD7");
      expect(InstrumentCode.COMPLEMENTARY).toBe("COMPLEMENTARY");
    });

    it("debe contener las categorías clínicas de instrumentos", () => {
      expect(InstrumentCategory.DEPRESSION).toBe("DEPRESSION");
      expect(InstrumentCategory.ANXIETY).toBe("ANXIETY");
      expect(InstrumentCategory.COMPLEMENTARY).toBe("COMPLEMENTARY");
    });

    it("debe contener los estados del ciclo de vida de versión de instrumento", () => {
      expect(InstrumentVersionStatus.DRAFT).toBe("DRAFT");
      expect(InstrumentVersionStatus.IN_REVIEW).toBe("IN_REVIEW");
      expect(InstrumentVersionStatus.APPROVED).toBe("APPROVED");
      expect(InstrumentVersionStatus.PUBLISHED).toBe("PUBLISHED");
      expect(InstrumentVersionStatus.ARCHIVED).toBe("ARCHIVED");
    });
  });

  describe("Instrumento Canónico PHQ-9 (RF-EVAL-02)", () => {
    it("RF-EVAL-02/CA-01: Los nueve ítems se muestran en orden y con opciones válidas", () => {
      const phq9 = CANONICAL_PHQ9_INSTRUMENT;
      expect(phq9.code).toBe(InstrumentCode.PHQ9);
      expect(phq9.items).toHaveLength(9);

      // Orden estricto del 1 al 9
      phq9.items.forEach((item, index) => {
        expect(item.order).toBe(index + 1);
        expect(item.itemCode).toBe(`phq9_${index + 1}`);
        expect(item.isRequired).toBe(true);
        expect(item.options).toHaveLength(4);
      });
      expect(validateInstrumentItemsOrder(phq9.items)).toBe(true);
      expect(hasUniqueItemCodes(phq9.items)).toBe(true);
    });

    it("RF-EVAL-02/CA-02: Cada respuesta usa un valor permitido por el instrumento (0 a 3)", () => {
      const phq9 = CANONICAL_PHQ9_INSTRUMENT;
      expect(phq9.scaleOptions).toEqual([
        { value: 0, label: "Para nada" },
        { value: 1, label: "Varios días" },
        { value: 2, label: "Más de la mitad de los días" },
        { value: 3, label: "Casi todos los días" },
      ]);

      phq9.items.forEach((item) => {
        const optionValues = item.options.map((o) => o.value);
        expect(optionValues).toEqual([0, 1, 2, 3]);
      });
    });

    it("RF-EVAL-02/CA-03: El sistema detecta el ítem 9 relacionado con autolesión como señal crítica", () => {
      const phq9 = CANONICAL_PHQ9_INSTRUMENT;
      const item9 = phq9.items.find((i) => i.itemCode === "phq9_9");
      expect(item9).toBeDefined();
      expect(item9?.isCriticalSignal).toBe(true);

      // Los demás ítems no son señal crítica directa
      const otherItems = phq9.items.filter((i) => i.itemCode !== "phq9_9");
      otherItems.forEach((item) => {
        expect(item.isCriticalSignal).toBeFalsy();
      });

      // Detección funcional de señal crítica con valor > 0
      expect(detectCriticalSignalItem({ phq9_9: 0 })).toBe(false);
      expect(detectCriticalSignalItem({ phq9_9: 1 })).toBe(true);
      expect(detectCriticalSignalItem({ phq9_9: 2 })).toBe(true);
      expect(detectCriticalSignalItem({ phq9_9: 3 })).toBe(true);
      expect(detectCriticalSignalItem({ phq9_1: 3, phq9_2: 3 })).toBe(false);
    });

    it("RF-EVAL-02/CA-04: El instrumento no contiene afirmaciones o etiquetas diagnósticas", () => {
      const phq9 = CANONICAL_PHQ9_INSTRUMENT;
      const lowerTitle = phq9.title.toLowerCase();
      const lowerDesc = (phq9.description || "").toLowerCase();
      const lowerInstructions = phq9.instructions.toLowerCase();

      // No formula diagnósticos patologizantes en presentación del instrumento
      expect(lowerTitle).not.toContain("diagnóstico");
      expect(lowerDesc).not.toContain("diagnóstico clínico definitivo");
      expect(lowerInstructions).toContain("últimas 2 semanas");
      expect(phq9.sourceReference).toContain("Kroenke");
    });
  });

  describe("Instrumento Canónico GAD-7 (RF-EVAL-03)", () => {
    it("RF-EVAL-03/CA-01: Los siete ítems se muestran de forma completa y ordenada", () => {
      const gad7 = CANONICAL_GAD7_INSTRUMENT;
      expect(gad7.code).toBe(InstrumentCode.GAD7);
      expect(gad7.items).toHaveLength(7);

      // Orden estricto del 1 al 7
      gad7.items.forEach((item, index) => {
        expect(item.order).toBe(index + 1);
        expect(item.itemCode).toBe(`gad7_${index + 1}`);
        expect(item.isRequired).toBe(true);
        expect(item.options).toHaveLength(4);
      });
      expect(validateInstrumentItemsOrder(gad7.items)).toBe(true);
      expect(hasUniqueItemCodes(gad7.items)).toBe(true);
    });

    it("RF-EVAL-03/CA-02: Cada respuesta es validada antes de procesar el resultado", () => {
      const gad7 = CANONICAL_GAD7_INSTRUMENT;
      expect(gad7.scaleOptions).toEqual([
        { value: 0, label: "Para nada" },
        { value: 1, label: "Varios días" },
        { value: 2, label: "Más de la mitad de los días" },
        { value: 3, label: "Casi todos los días" },
      ]);

      const validAnswers = {
        gad7_1: 0,
        gad7_2: 1,
        gad7_3: 2,
        gad7_4: 3,
        gad7_5: 0,
        gad7_6: 1,
        gad7_7: 2,
      };
      const validation = isValidInstrumentResponse(gad7, validAnswers);
      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    it("RF-EVAL-03/CA-02: Rechaza respuestas fuera de rango o con ítems faltantes", () => {
      const gad7 = CANONICAL_GAD7_INSTRUMENT;

      // Fuera de rango (HU-EVAL-03/CA-02)
      const invalidRangeAnswers = {
        gad7_1: 4, // Inválido (máximo es 3)
        gad7_2: 1,
        gad7_3: 2,
        gad7_4: 3,
        gad7_5: 0,
        gad7_6: 1,
        gad7_7: 2,
      };
      const rangeValidation = isValidInstrumentResponse(
        gad7,
        invalidRangeAnswers,
      );
      expect(rangeValidation.isValid).toBe(false);
      expect(rangeValidation.errors.some((e) => e.itemCode === "gad7_1")).toBe(
        true,
      );

      // Ítems faltantes (HU-EVAL-02/CA-02)
      const missingAnswers = {
        gad7_1: 1,
        gad7_2: 2,
      };
      const missingValidation = isValidInstrumentResponse(gad7, missingAnswers);
      expect(missingValidation.isValid).toBe(false);
      expect(missingValidation.errors.length).toBe(5); // faltan 5 de los 7
    });

    it("RF-EVAL-03/CA-03: El cálculo y metadatos quedan estructurados para el motor de reglas local", () => {
      const gad7 = CANONICAL_GAD7_INSTRUMENT;
      expect(gad7.sourceReference).toContain("Spitzer");
      expect(gad7.referencePeriod).toBe("Durante las últimas 2 semanas");
      expect(gad7.language).toBe("es");
    });
  });

  describe("Preguntas Complementarias de Contexto (RF-EVAL-04)", () => {
    it("RF-EVAL-04/CA-01: Las preguntas se identifican explícitamente como complementarias", () => {
      const comp = CANONICAL_COMPLEMENTARY_INSTRUMENT;
      expect(comp.code).toBe(InstrumentCode.COMPLEMENTARY);
      expect(comp.category).toBe(InstrumentCategory.COMPLEMENTARY);
      expect(comp.isComplementary).toBe(true);

      comp.items.forEach((item) => {
        expect(item.isComplementary).toBe(true);
      });
    });

    it("RF-EVAL-04/CA-02: El estudiante puede seleccionar 'Prefiero no responder' cuando corresponda", () => {
      const comp = CANONICAL_COMPLEMENTARY_INSTRUMENT;
      comp.items.forEach((item) => {
        expect(item.allowPreferNotToAnswer).toBe(true);
        const preferNotOption = item.options.find(
          (o) =>
            o.value === "PREFER_NOT_TO_ANSWER" ||
            o.label === "Prefiero no responder",
        );
        expect(preferNotOption).toBeDefined();
      });

      // Valida respuesta que contiene "PREFER_NOT_TO_ANSWER"
      const compAnswers = {
        comp_academic_stress: "PREFER_NOT_TO_ANSWER",
        comp_sleep_quality: "MODERATE",
        comp_social_support: "PREFER_NOT_TO_ANSWER",
        comp_daily_impact: "LOW",
      };
      const validation = isValidInstrumentResponse(comp, compAnswers);
      expect(validation.isValid).toBe(true);
    });

    it("RF-EVAL-04/CA-03: No impone respuestas obligatorias que bloqueen la evaluación si no se desea contestar", () => {
      const comp = CANONICAL_COMPLEMENTARY_INSTRUMENT;
      // Preguntas complementarias son opcionales o permiten omisión explícita
      comp.items.forEach((item) => {
        expect(item.isRequired).toBe(false);
      });

      const emptyAnswers = {};
      const validation = isValidInstrumentResponse(comp, emptyAnswers);
      expect(validation.isValid).toBe(true);
    });
  });

  describe("Vigencia y Control de Versiones (RNF-MOD-05 / CM-RUL-001)", () => {
    it("determina correctamente si una versión está vigente en una fecha dada", () => {
      const pastVersion = {
        validFrom: new Date("2026-01-01T00:00:00Z"),
        validTo: new Date("2026-06-30T23:59:59Z"),
      };
      const currentVersion = {
        validFrom: new Date("2026-07-01T00:00:00Z"),
        validTo: null,
      };

      const dateInPast = new Date("2026-03-15T00:00:00Z");
      const dateInCurrent = new Date("2026-10-28T00:00:00Z");

      expect(isInstrumentVersionEffective(pastVersion, dateInPast)).toBe(true);
      expect(isInstrumentVersionEffective(pastVersion, dateInCurrent)).toBe(
        false,
      );
      expect(isInstrumentVersionEffective(currentVersion, dateInCurrent)).toBe(
        true,
      );
    });

    it("detecta ítems con códigos duplicados o desordenados", () => {
      const duplicatedItems = [
        {
          itemCode: "item_1",
          order: 1,
          questionText: "Q1",
          isRequired: true,
          options: [],
        },
        {
          itemCode: "item_1",
          order: 2,
          questionText: "Q2",
          isRequired: true,
          options: [],
        },
      ];
      expect(hasUniqueItemCodes(duplicatedItems)).toBe(false);

      const disorderedItems = [
        {
          itemCode: "item_1",
          order: 2,
          questionText: "Q1",
          isRequired: true,
          options: [],
        },
        {
          itemCode: "item_2",
          order: 1,
          questionText: "Q2",
          isRequired: true,
          options: [],
        },
      ];
      expect(validateInstrumentItemsOrder(disorderedItems)).toBe(false);
    });
  });
});
