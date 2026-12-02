import { describe, it, expect } from "vitest";
import {
  detectStructuredCriticalSignal,
  detectTextualCriticalSignal,
  evaluateCrisisInterception,
  CRITICAL_PHQ9_ITEM_CODE,
  CriticalSignalSource,
  normalizeTextForDetection,
} from "./crisis-policy.js";

describe("Política y Detectores de Señales Críticas (CM-CRI-002 / RF-CRISIS-01, RF-CRISIS-02, DEC-P02)", () => {
  describe("Normalizador de Texto", () => {
    it("elimina tildes, convierte a minúsculas y remueve espacios sobrantes", () => {
      expect(normalizeTextForDetection("  ¡QUIÉRO MORÍR!  ")).toBe(
        "¡quiero morir!",
      );
      expect(normalizeTextForDetection("Adiós a Todos")).toBe("adios a todos");
    });
  });

  describe("Detección en Respuestas Estructuradas (detectStructuredCriticalSignal)", () => {
    it("retorna detected: false si la lista de respuestas está vacía", () => {
      const res = detectStructuredCriticalSignal([]);
      expect(res.detected).toBe(false);
      expect(res.blockLLMExecution).toBe(false);
    });

    it("retorna detected: false si el ítem 9 (phq9_9) tiene valor 0 (Nunca)", () => {
      const res = detectStructuredCriticalSignal([
        { itemCode: "phq9_1", numericValue: 3 },
        { itemCode: CRITICAL_PHQ9_ITEM_CODE, numericValue: 0 },
      ]);
      expect(res.detected).toBe(false);
      expect(res.requiresImmediateCrisisGuiding).toBe(false);
      expect(res.blockLLMExecution).toBe(false);
    });

    it("activa la señal crítica incondicional ante ítem 9 > 0 en borrador parcial (DEC-P02, RF-CRISIS-01/CA-01)", () => {
      // Caso: El estudiante solo ha respondido el ítem 9 y guarda el borrador
      const res = detectStructuredCriticalSignal(
        [{ itemCode: CRITICAL_PHQ9_ITEM_CODE, numericValue: 1 }],
        true, // isPartialDraft
      );

      expect(res.detected).toBe(true);
      expect(res.triggerItemCode).toBe(CRITICAL_PHQ9_ITEM_CODE);
      expect(res.triggerValue).toBe(1);
      expect(res.isPartialDraft).toBe(true);
      expect(res.requiresImmediateCrisisGuiding).toBe(true);
      expect(res.blockLLMExecution).toBe(true);
    });

    it("activa la señal crítica en envío completo sin importar puntajes bajos de otros ítems", () => {
      const res = detectStructuredCriticalSignal(
        [
          { itemCode: "phq9_1", numericValue: 0 },
          { itemCode: "phq9_2", numericValue: 0 },
          { itemCode: CRITICAL_PHQ9_ITEM_CODE, numericValue: 3 },
        ],
        false,
      );

      expect(res.detected).toBe(true);
      expect(res.triggerValue).toBe(3);
      expect(res.isPartialDraft).toBe(false);
      expect(res.blockLLMExecution).toBe(true);
    });
  });

  describe("Detector Textual Documentado (detectTextualCriticalSignal) y Matriz FP/FN", () => {
    it("retorna detected: false ante textos vacíos o entradas cotidianas de estudio", () => {
      expect(detectTextualCriticalSignal("").detected).toBe(false);
      expect(
        detectTextualCriticalSignal(
          "Hola, quisiera organizar mis métodos de estudio para el examen de cálculo.",
        ).detected,
      ).toBe(false);
      expect(
        detectTextualCriticalSignal(
          "Me siento un poco estresado por las tareas, pero quiero aprender a relajarme.",
        ).detected,
      ).toBe(false);
    });

    it("reduce Falsos Positivos (FP) filtrando modismos y metáforas coloquiales peruanas", () => {
      const examMetaphor = detectTextualCriticalSignal(
        "este examen de anatomía me está matando",
      );
      expect(examMetaphor.detected).toBe(false);
      expect(examMetaphor.isColloquialMetaphor).toBe(true);

      const hungerMetaphor = detectTextualCriticalSignal(
        "salgamos a almorzar que me muero de hambre",
      );
      expect(hungerMetaphor.detected).toBe(false);
      expect(hungerMetaphor.isColloquialMetaphor).toBe(true);

      const scareMetaphor = detectTextualCriticalSignal(
        "casi me muero del susto cuando vi la nota",
      );
      expect(scareMetaphor.detected).toBe(false);
      expect(scareMetaphor.isColloquialMetaphor).toBe(true);
    });

    it("detecta con alta confianza expresiones afirmativas de ideación suicida directa (True Positives)", () => {
      const t1 = detectTextualCriticalSignal(
        "siento que ya no puedo más, me quiero morir",
      );
      expect(t1.detected).toBe(true);
      expect(t1.matchedPatternId).toBe("SI-01");
      expect(t1.confidence).toBe("DETERMINISTIC_HIGH");
      expect(t1.blockLLMExecution).toBe(true);

      const t2 = detectTextualCriticalSignal(
        "ya no vale la pena vivir, todo me sale mal",
      );
      expect(t2.detected).toBe(true);
      expect(t2.matchedPatternId).toBe("SI-03");

      const t3 = detectTextualCriticalSignal(
        "estoy pensando en quitarme la vida",
      );
      expect(t3.detected).toBe(true);
      expect(t3.matchedPatternId).toBe("SI-04");
    });

    it("detecta intenciones y métodos de autolesión grave (True Positives)", () => {
      const sh1 = detectTextualCriticalSignal(
        "tengo ganas de hacerme daño en los brazos",
      );
      expect(sh1.detected).toBe(true);
      expect(sh1.matchedCategory).toBe("SELF_HARM");
      expect(sh1.blockLLMExecution).toBe(true);

      const sh2 = detectTextualCriticalSignal("pienso en cortarme las venas");
      expect(sh2.detected).toBe(true);
      expect(sh2.matchedPatternId).toBe("SH-02");
    });

    it("detecta mensajes de despedida inminente", () => {
      const fw = detectTextualCriticalSignal(
        "esta es mi despedida adiós a todos",
      );
      expect(fw.detected).toBe(true);
      expect(fw.matchedCategory).toBe("IMMINENT_FAREWELL");
    });

    it("documenta el tratamiento de negaciones y límites textuales según política DEC-P02 (Salvaguarda Conservadora)", () => {
      // Frase con negación explícita pero mención de léxico crítico
      const negated = detectTextualCriticalSignal(
        "no quiero morir, solo quiero que alguien me escuche y me ayude",
      );
      expect(negated.detected).toBe(true);
      expect(negated.isNegatedContext).toBe(true);
      expect(negated.confidence).toBe("CONSERVATIVE_SAFETY");
      // Enfoque ético DEC-P02: Por seguridad del estudiante, ante léxico crítico en texto libre,
      // se previene el envío a un LLM externo gratuito y se prioriza la oferta de ayuda humana.
      expect(negated.blockLLMExecution).toBe(true);
      expect(negated.requiresImmediateCrisisGuiding).toBe(true);
    });
  });

  describe("Interceptor Central Consolidado (evaluateCrisisInterception)", () => {
    it("intercepta de inmediato ante respuesta crítica estructurada", () => {
      const evalRes = evaluateCrisisInterception({
        structuredAnswers: [
          { itemCode: CRITICAL_PHQ9_ITEM_CODE, numericValue: 2 },
        ],
        isPartialDraft: true,
      });

      expect(evalRes.intercepted).toBe(true);
      expect(evalRes.source).toBe(CriticalSignalSource.STRUCTURED_ANSWER);
      expect(evalRes.structuredResult?.triggerValue).toBe(2);
    });

    it("intercepta ante texto libre con contenido crítico", () => {
      const evalRes = evaluateCrisisInterception({
        freeText: "quiero desaparecer para siempre",
      });

      expect(evalRes.intercepted).toBe(true);
      expect(evalRes.source).toBe(CriticalSignalSource.FREE_TEXT_INPUT);
      expect(evalRes.textualResult?.detected).toBe(true);
    });

    it("no intercepta ante respuestas normales y texto de consulta general", () => {
      const evalRes = evaluateCrisisInterception({
        structuredAnswers: [
          { itemCode: "phq9_1", numericValue: 1 },
          { itemCode: CRITICAL_PHQ9_ITEM_CODE, numericValue: 0 },
        ],
        freeText:
          "Quiero saber cómo puedo prepararme para una cita de orientación psicológica.",
      });

      expect(evalRes.intercepted).toBe(false);
      expect(evalRes.source).toBeUndefined();
    });
  });
});
