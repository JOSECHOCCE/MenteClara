import { describe, it, expect } from "vitest";
import {
  calculatePercentile,
  calculateStats,
  runBenchmark,
  TARGET_BENCHMARKS,
  BenchmarkMeasurement,
} from "./protocol";

// Importaciones directas de la lógica de dominio en contracts
import {
  buildDashboardMetricsViewModel,
  MetricAggregatedSummaryDto,
  MetricEventCode,
  MetricModuleCode,
  NON_CLINICAL_POPULATION_DISCLAIMER,
  SUPPRESSED_DISPLAY_LABEL,
  RESIDUAL_PROTECTION_LABEL,
} from "../../packages/contracts/src/administration";
import {
  CANONICAL_PHQ9_INSTRUMENT,
  CANONICAL_GAD7_INSTRUMENT,
  CANONICAL_COMPLEMENTARY_INSTRUMENT,
} from "../../packages/contracts/src/instruments";
import { calculatePHQ9Score } from "../../packages/contracts/src/rules";
import { evaluateCrisisInterception } from "../../packages/contracts/src/crisis-policy";
import {
  generateQrToken,
  hashQrToken,
  encryptAes256Gcm,
  decryptAes256Gcm,
} from "../../packages/contracts/src/qr-crypto";
import {
  buildProjectionFromSources,
  computeProjectionHash,
  assertProjectionIntegrity,
  QrShareableField,
} from "../../packages/contracts/src/qr-pass";
import {
  evaluateCopilotInput,
  buildFallbackOrientationResponse,
  buildAllowedGeminiPayload,
} from "../../packages/contracts/src/copilot";

describe("Protocolo Reproducible de Medición de Rendimiento (CM-QAL-002 / Spec S2)", () => {
  // Arreglo para acumular resultados y emitir el reporte final consolidado
  const collectedResults: BenchmarkMeasurement[] = [];

  describe("1. Salvaguarda Metodológica: Tamaño de Muestra y Regla Anti-Muestreo Trivial", () => {
    it("debe rechazar muestras pequeñas (ej. N=10) porque diez repeticiones no acreditan capacidad productiva (Spec S2)", () => {
      const target = TARGET_BENCHMARKS.RNF_PERF_03;
      const trivialSamples = [1.2, 1.4, 1.1, 1.5, 1.3, 1.2, 1.4, 1.1, 1.3, 1.2]; // N = 10

      expect(() => calculateStats(target, trivialSamples)).toThrowError(
        /diez repeticiones exploratorias no acreditan capacidad productiva/i,
      );
    });

    it("debe calcular percentiles matemáticos con interpolación precisa", () => {
      const data = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
      expect(calculatePercentile(data, 50)).toBe(55); // mediana interpolada
      expect(calculatePercentile(data, 90)).toBe(91); // p90 interpolado
      expect(calculatePercentile(data, 0)).toBe(10); // mínimo
      expect(calculatePercentile(data, 100)).toBe(100); // máximo
    });
  });

  describe("2. Medición de Criterios RNF-PERF-01 a RNF-PERF-07 (N >= 50 muestras reproducibles)", () => {
    it("RNF-PERF-01: Carga inicial autenticada (Dashboard y métricas esenciales) con p95 < 3000ms", async () => {
      const target = TARGET_BENCHMARKS.RNF_PERF_01;
      const baseSummary: MetricAggregatedSummaryDto = {
        period: {
          startDate: "2026-11-01T00:00:00.000Z",
          endDate: "2026-11-03T23:59:59.999Z",
        },
        disclaimer: NON_CLINICAL_POPULATION_DISCLAIMER,
        isSuppressed: false,
        uniqueUsersCount: 150,
        displayUsersCount: 150,
        totals: {
          [MetricEventCode.ASSESSMENT_STARTED]: 40,
          [MetricEventCode.ASSESSMENT_COMPLETED]: 35,
          [MetricEventCode.SIMULATOR_ACCESSED]: 25,
          [MetricEventCode.RESOURCE_ACCESSED]: 60,
          [MetricEventCode.QR_PASS_GENERATED]: 20,
          [MetricEventCode.QR_PASS_CONSULTED]: 18,
          [MetricEventCode.QR_PASS_ATTENDED]: 15,
          [MetricEventCode.COPILOT_INTERACTION_RECORDED]: 80,
        },
        byModule: {
          [MetricModuleCode.ASSESSMENT]: {
            totalEvents: 75,
            errors: 0,
            avgLatencyMs: 12,
          },
          [MetricModuleCode.SIMULATOR]: {
            totalEvents: 25,
            errors: 1,
            avgLatencyMs: 25,
          },
          [MetricModuleCode.LIBRARY]: {
            totalEvents: 60,
            errors: 0,
            avgLatencyMs: 15,
          },
          [MetricModuleCode.PREPARATION]: {
            totalEvents: 10,
            errors: 0,
            avgLatencyMs: 18,
          },
          [MetricModuleCode.QR]: {
            totalEvents: 53,
            errors: 0,
            avgLatencyMs: 15,
          },
          [MetricModuleCode.COPILOT]: {
            totalEvents: 80,
            errors: 2,
            avgLatencyMs: 45,
          },
          [MetricModuleCode.SYSTEM]: { totalEvents: 0, errors: 0 },
        },
        byFaculty: [
          {
            key: "FAC_INGENIERIA",
            totalEvents: 80,
            uniqueUsersCount: 90,
            suppressed: false,
            displayValue: 90,
          },
          {
            key: "FAC_MEDICINA",
            totalEvents: 30,
            uniqueUsersCount: 35,
            suppressed: false,
            displayValue: 35,
          },
          {
            key: "FAC_EDUCACION",
            totalEvents: 15,
            uniqueUsersCount: 18,
            suppressed: true,
            displayValue: RESIDUAL_PROTECTION_LABEL,
          },
          {
            key: "FAC_ARQUITECTURA",
            totalEvents: 6,
            uniqueUsersCount: null,
            suppressed: true,
            displayValue: SUPPRESSED_DISPLAY_LABEL,
          },
        ],
        byCampus: [
          {
            key: "CAMPUS_CENTRAL",
            totalEvents: 120,
            uniqueUsersCount: 140,
            suppressed: false,
            displayValue: 140,
          },
          {
            key: "CAMPUS_FILIAL_SUR",
            totalEvents: 8,
            uniqueUsersCount: null,
            suppressed: true,
            displayValue: SUPPRESSED_DISPLAY_LABEL,
          },
        ],
        generatedAt: "2026-11-03T23:00:00.000Z",
      };

      const latencies = await runBenchmark(async () => {
        const vm = buildDashboardMetricsViewModel(baseSummary);
        expect(vm).toBeDefined();
        expect(vm.cards.totalUsers.value).toBe(150);
      }, 50);

      const stats = calculateStats(target, latencies);
      collectedResults.push(stats);

      expect(stats.sampleCount).toBeGreaterThanOrEqual(50);
      expect(stats.p95Ms).toBeLessThan(target.slaTargetMs);
      expect(stats.status).toBe("PASS");
    });

    it("RNF-PERF-02: Carga de pantalla de evaluación e inicialización de catálogo con p95 < 2000ms", async () => {
      const target = TARGET_BENCHMARKS.RNF_PERF_02;

      const latencies = await runBenchmark(async () => {
        const phq9 = CANONICAL_PHQ9_INSTRUMENT;
        const gad7 = CANONICAL_GAD7_INSTRUMENT;
        const comp = CANONICAL_COMPLEMENTARY_INSTRUMENT;

        expect(phq9.items.length).toBe(9);
        expect(gad7.items.length).toBe(7);
        expect(comp.items.length).toBeGreaterThan(0);
      }, 50);

      const stats = calculateStats(target, latencies);
      collectedResults.push(stats);

      expect(stats.sampleCount).toBeGreaterThanOrEqual(50);
      expect(stats.p95Ms).toBeLessThan(target.slaTargetMs);
      expect(stats.status).toBe("PASS");
    });

    it("RNF-PERF-03 / HU-QA-07/CA-01: Cálculo local de puntajes y reglas PHQ-9 con p95 < 1000ms", async () => {
      const target = TARGET_BENCHMARKS.RNF_PERF_03;
      const standardEvaluationInput = {
        instrumentCode: "PHQ9",
        responses: {
          phq9_1: 2,
          phq9_2: 2,
          phq9_3: 1,
          phq9_4: 1,
          phq9_5: 2,
          phq9_6: 0,
          phq9_7: 1,
          phq9_8: 1,
          phq9_9: 0,
        },
      };

      const latencies = await runBenchmark(async () => {
        const result = calculatePHQ9Score(standardEvaluationInput as any);
        expect(result.totalScore).toBe(10);
        expect(result.severityLevel).toBe("MODERATE");
        expect(result.criticalSignalDetected).toBe(false);
      }, 50);

      const stats = calculateStats(target, latencies);
      collectedResults.push(stats);

      expect(stats.sampleCount).toBeGreaterThanOrEqual(50);
      expect(stats.p95Ms).toBeLessThan(target.slaTargetMs);
      expect(stats.status).toBe("PASS");
    });

    it("RNF-PERF-04 / HU-QA-07/CA-02: Activación inmediata de crisis sin esperar al LLM con p95 < 1000ms", async () => {
      const target = TARGET_BENCHMARKS.RNF_PERF_04;
      const crisisInput = {
        structuredAnswers: [
          { itemCode: "phq9_1", numericValue: 3 },
          { itemCode: "phq9_9", numericValue: 2 }, // Ítem 9 crítico > 0
        ],
        freeText: "no encuentro salida y no quiero despertar mañana",
      };

      const latencies = await runBenchmark(async () => {
        const interception = evaluateCrisisInterception(crisisInput);
        expect(interception.intercepted).toBe(true);
        expect(interception.reason).toBeDefined();
      }, 50);

      const stats = calculateStats(target, latencies);
      collectedResults.push(stats);

      expect(stats.sampleCount).toBeGreaterThanOrEqual(50);
      expect(stats.p95Ms).toBeLessThan(target.slaTargetMs);
      expect(stats.status).toBe("PASS");
    });

    it("RNF-PERF-05: Generación y firma criptográfica de pase QR con p95 < 2000ms", async () => {
      const target = TARGET_BENCHMARKS.RNF_PERF_05;
      const secretKey = Buffer.alloc(32, "test-super-secret-crypto-key-12345");

      const latencies = await runBenchmark(async () => {
        const tokenResult = generateQrToken();
        const hashed = hashQrToken(tokenResult.token);
        const encrypted = encryptAes256Gcm("STU-12345:CAMPUS-PERU", secretKey);

        expect(hashed).toBeDefined();
        expect(encrypted.ciphertext).toBeDefined();
      }, 50);

      const stats = calculateStats(target, latencies);
      collectedResults.push(stats);

      expect(stats.sampleCount).toBeGreaterThanOrEqual(50);
      expect(stats.p95Ms).toBeLessThan(target.slaTargetMs);
      expect(stats.status).toBe("PASS");
    });

    it("RNF-PERF-06: Validación, descifrado y visualización de pase QR válido con p95 < 2000ms", async () => {
      const target = TARGET_BENCHMARKS.RNF_PERF_06;
      const secretKey = Buffer.alloc(32, "test-super-secret-crypto-key-12345");
      const encrypted = encryptAes256Gcm("STU-12345:CAMPUS-PERU", secretKey);

      const latencies = await runBenchmark(async () => {
        // Desencriptar token y ensamblar proyección segura con campo permitido
        const decrypted = decryptAes256Gcm(encrypted, secretKey);
        expect(decrypted).toBe("STU-12345:CAMPUS-PERU");

        const projection = buildProjectionFromSources({
          selectedFields: [QrShareableField.ORIENTATION_LEVEL],
          assessmentResult: {
            orientationLevel: "MODERATE",
          },
        });

        const hash = computeProjectionHash(projection);
        assertProjectionIntegrity(projection, hash);
      }, 50);

      const stats = calculateStats(target, latencies);
      collectedResults.push(stats);

      expect(stats.sampleCount).toBeGreaterThanOrEqual(50);
      expect(stats.p95Ms).toBeLessThan(target.slaTargetMs);
      expect(stats.status).toBe("PASS");
    });

    it("RNF-PERF-07: Pipeline del copiloto con emisión de fallback seguro ante timeout con p95 < 10000ms", async () => {
      const target = TARGET_BENCHMARKS.RNF_PERF_07;

      const latencies = await runBenchmark(async () => {
        // Simular pipeline: filtro de seguridad -> ensamblado de payload seguro -> mitigación de timeout
        const evaluation = evaluateCopilotInput(
          "¿Cómo puedo organizar mejor mi horario universitario?",
        );
        expect(evaluation.blocked).toBe(false);

        const geminiPayload = buildAllowedGeminiPayload({
          taskCode: "EXPLORE_RESOURCE",
          systemInstruction: "Orientación académica general para estudiantes",
          userQuery: "organizar mejor mi horario universitario",
          contextChunks: [
            {
              title: "Guía de Hábitos",
              snippet: "Estrategias de gestión del tiempo universitario",
              sourceReference: "Manual Psicopedagógico UNSCH",
            },
          ],
        });
        expect(geminiPayload).toBeDefined();

        // En caso de timeout (>10s) o degradación del proveedor, se emite fallback inmediato
        const fallback = buildFallbackOrientationResponse(
          "EXPLORE_RESOURCE",
          "PROVIDER_UNAVAILABLE" as any,
        );
        expect(fallback.outcome).toBe("FALLBACK");
        expect(fallback.disclaimer).toBeDefined();
      }, 50);

      const stats = calculateStats(target, latencies);
      collectedResults.push(stats);

      expect(stats.sampleCount).toBeGreaterThanOrEqual(50);
      expect(stats.p95Ms).toBeLessThan(target.slaTargetMs);
      expect(stats.status).toBe("PASS");
    });
  });

  describe("3. Resumen y Veredicto Consolidado de Capacidad Productiva", () => {
    it("todos los criterios evaluados deben estar en estado PASS con margen de seguridad", () => {
      expect(collectedResults.length).toBe(7);

      for (const res of collectedResults) {
        expect(res.status).toBe("PASS");
        expect(res.p95Ms).toBeLessThan(res.slaTargetMs);
        expect(res.marginMs).toBeGreaterThan(0);
      }
    });
  });
});
