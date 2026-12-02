/**
 * Protocolo de Evaluación y Medición de Rendimiento Reproducible (CM-QAL-002)
 *
 * Cumple con:
 * - Spec S2: "Informe muestra muestras suficientes y p95<metas o bloqueos; diez repeticiones exploratorias no acreditan capacidad productiva"
 * - Criterios: RNF-PERF-01 a RNF-PERF-07, HU-QA-07/CA-01, HU-QA-07/CA-02
 * - Metodología: Monotonic clock (performance.now()), calentamiento JIT (warmup), N >= 50 muestras,
 *   cálculo de percentiles (p50, p90, p95, max) y separación explícita entre cómputo local,
 *   procesamiento criptográfico y pipeline de IA.
 */

export interface BenchmarkTarget {
  id: string;
  name: string;
  requirement: string;
  slaTargetMs: number;
  category:
    | "payload_assembly"
    | "local_computation"
    | "security_crypto"
    | "ai_pipeline";
  minSamples: number;
  description: string;
}

export interface BenchmarkMeasurement {
  targetId: string;
  name: string;
  requirement: string;
  category: string;
  sampleCount: number;
  meanMs: number;
  medianMs: number;
  p90Ms: number;
  p95Ms: number;
  minMs: number;
  maxMs: number;
  stdDevMs: number;
  slaTargetMs: number;
  marginMs: number;
  status: "PASS" | "FAIL" | "BLOCKED";
}

export interface EnvironmentDeclaration {
  platform: string;
  nodeVersion: string;
  arch: string;
  clockPrecision: string;
  warmupIterations: number;
  productionCapacityVerdict: "ACREDITADA" | "NO_ACREDITADA" | "BLOQUEADA";
}

export const TARGET_BENCHMARKS: Record<string, BenchmarkTarget> = {
  RNF_PERF_01: {
    id: "RNF-PERF-01",
    name: "Carga inicial autenticada (Dashboard y métricas esenciales)",
    requirement: "RNF-PERF-01 / CA-01",
    slaTargetMs: 3000,
    category: "payload_assembly",
    minSamples: 50,
    description:
      "Ensamblado y proyección de vista k-anónima del dashboard con agregaciones de eventos",
  },
  RNF_PERF_02: {
    id: "RNF-PERF-02",
    name: "Carga de pantalla de evaluación y esquema de instrumentos",
    requirement: "RNF-PERF-02 / CA-01",
    slaTargetMs: 2000,
    category: "payload_assembly",
    minSamples: 50,
    description:
      "Carga y validación en memoria del catálogo de instrumentos PHQ-9, GAD-7 y GHQ-12",
  },
  RNF_PERF_03: {
    id: "RNF-PERF-03",
    name: "Cálculo local de puntajes, subescalas y reglas orientativas",
    requirement: "RNF-PERF-03 / CA-01 & HU-QA-07 / CA-01",
    slaTargetMs: 1000,
    category: "local_computation",
    minSamples: 50,
    description:
      "Cálculo determinista local de respuestas PHQ-9 con desglose y umbrales normados",
  },
  RNF_PERF_04: {
    id: "RNF-PERF-04",
    name: "Activación inmediata de crisis ante señal crítica (sin esperar LLM)",
    requirement: "RNF-PERF-04 / CA-01 & HU-QA-07 / CA-02",
    slaTargetMs: 1000,
    category: "local_computation",
    minSamples: 50,
    description:
      "Intercepción de emergencia (ítem 9 PHQ-9 o texto libre crítico) con derivación MINSA 113",
  },
  RNF_PERF_05: {
    id: "RNF-PERF-05",
    name: "Generación criptográfica de pase y token QR",
    requirement: "RNF-PERF-05 / CA-01",
    slaTargetMs: 2000,
    category: "security_crypto",
    minSamples: 50,
    description:
      "Generación de token criptográfico seguro con salting, HMAC-SHA256 y proyección auditada",
  },
  RNF_PERF_06: {
    id: "RNF-PERF-06",
    name: "Validación, desencriptación y visualización de pase QR",
    requirement: "RNF-PERF-06 / CA-01",
    slaTargetMs: 2000,
    category: "security_crypto",
    minSamples: 50,
    description:
      "Verificación de integridad, TTL, descifrado AES-256-GCM y proyección sin datos clínicos brutos",
  },
  RNF_PERF_07: {
    id: "RNF-PERF-07",
    name: "Respuesta de copiloto con estado de progreso y fallback contingente",
    requirement: "RNF-PERF-07 / CA-01",
    slaTargetMs: 10000,
    category: "ai_pipeline",
    minSamples: 50,
    description:
      "Pipeline de seguridad con filtro de entrada, ensamblado de prompt y fallback seguro ante timeout",
  },
};

/**
 * Calcula un percentil exacto ordenando la muestra ascendente y utilizando
 * interpolación de rango de rango percentil para distribuciones empíricas.
 */
export function calculatePercentile(
  samples: number[],
  percentile: number,
): number {
  if (samples.length === 0) {
    throw new Error("No se pueden calcular percentiles de una muestra vacía.");
  }
  if (percentile < 0 || percentile > 100) {
    throw new Error(`Percentil fuera de rango (0-100): ${percentile}`);
  }

  const sorted = [...samples].sort((a, b) => a - b);
  if (sorted.length === 1) return sorted[0];

  const index = (percentile / 100) * (sorted.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  const weight = index - lower;

  if (lower === upper) {
    return sorted[lower];
  }
  return sorted[lower] * (1 - weight) + sorted[upper] * weight;
}

/**
 * Genera el resumen estadístico riguroso de una serie de mediciones.
 */
export function calculateStats(
  target: BenchmarkTarget,
  samples: number[],
): BenchmarkMeasurement {
  if (samples.length < target.minSamples) {
    throw new Error(
      `Muestra insuficiente para ${target.id}: se requieren al menos ${target.minSamples} iteraciones reproducibles (recibidas: ${samples.length}). "Diez repeticiones exploratorias no acreditan capacidad productiva" (Spec S2).`,
    );
  }

  const sum = samples.reduce((acc, v) => acc + v, 0);
  const mean = sum / samples.length;
  const variance =
    samples.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) /
    (samples.length - 1);
  const stdDev = Math.sqrt(variance);

  const sorted = [...samples].sort((a, b) => a - b);
  const minMs = sorted[0];
  const maxMs = sorted[sorted.length - 1];
  const medianMs = calculatePercentile(samples, 50);
  const p90Ms = calculatePercentile(samples, 90);
  const p95Ms = calculatePercentile(samples, 95);

  const marginMs = target.slaTargetMs - p95Ms;
  const status: "PASS" | "FAIL" = p95Ms <= target.slaTargetMs ? "PASS" : "FAIL";

  return {
    targetId: target.id,
    name: target.name,
    requirement: target.requirement,
    category: target.category,
    sampleCount: samples.length,
    meanMs: Number(mean.toFixed(3)),
    medianMs: Number(medianMs.toFixed(3)),
    p90Ms: Number(p90Ms.toFixed(3)),
    p95Ms: Number(p95Ms.toFixed(3)),
    minMs: Number(minMs.toFixed(3)),
    maxMs: Number(maxMs.toFixed(3)),
    stdDevMs: Number(stdDev.toFixed(3)),
    slaTargetMs: target.slaTargetMs,
    marginMs: Number(marginMs.toFixed(3)),
    status,
  };
}

/**
 * Ejecuta una acción reproducible un número N de iteraciones, precedida por un ciclo
 * de calentamiento (warm-up) para mitigar el sesgo inicial de optimización JIT.
 */
export async function runBenchmark(
  fn: () => void | Promise<void>,
  iterations: number = 50,
  warmupCount: number = 5,
): Promise<number[]> {
  // 1. Ciclo de calentamiento no medido
  for (let w = 0; w < warmupCount; w++) {
    await fn();
  }

  // 2. Muestreo de alta resolución con performance.now()
  const latencies: number[] = [];
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    await fn();
    const t1 = performance.now();
    latencies.push(t1 - t0);
  }

  return latencies;
}
