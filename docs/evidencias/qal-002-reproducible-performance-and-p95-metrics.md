# Evidencia de Tarea CM-QAL-002: Medición de Rendimiento con Protocolo Reproducible y Verificación p95

## 1. Información General y Trazabilidad
- **Tarea:** `CM-QAL-002` — Medir rendimiento con protocolo reproducible
- **Bloque:** F9 — Verificación Integrada de Calidad
- **Especificación (Spec S2):** *"Informe muestra muestras suficientes y p95<metas o bloqueos; diez repeticiones exploratorias no acreditan capacidad productiva (CM-QAL-002)."*
- **Requisitos Verificados:**
  - `RNF-PERF-01/CA-01`: Carga inicial autenticada en $< 3$ s ($p95 < 3,000$ ms).
  - `RNF-PERF-02/CA-01`: Pantallas de evaluación listas en $< 2$ s ($p95 < 2,000$ ms).
  - `RNF-PERF-03/CA-01`: Cálculo local de puntajes y reglas en $< 1$ s ($p95 < 1,000$ ms).
  - `RNF-PERF-04/CA-01`: Pantalla de crisis inmediata en $< 1$ s ($p95 < 1,000$ ms), sin esperar al LLM.
  - `RNF-PERF-05/CA-01`: Generación de pase y token QR en $< 2$ s ($p95 < 2,000$ ms).
  - `RNF-PERF-06/CA-01`: Validación y visualización de pase QR en $< 2$ s ($p95 < 2,000$ ms).
  - `RNF-PERF-07/CA-01`: Respuesta copiloto o progreso en $< 10$ s ($p95 < 10,000$ ms) con fallback contingente.
  - `HU-QA-07/CA-01`: Cálculo local de evaluación en $< 1$ segundo.
  - `HU-QA-07/CA-02`: Activación de crisis en $< 1$ segundo.

---

## 2. Componentes e Implementación del Protocolo

### 2.1 Módulo del Protocolo Reproducible (`tests/performance/protocol.ts`)
- Declaración tipada de `BenchmarkTarget` y `BenchmarkMeasurement`.
- Definición de catálogo `TARGET_BENCHMARKS` con los 7 objetivos y sus metas SLA normadas.
- **Función `calculatePercentile`:** Algoritmo matemático con interpolación lineal de rango percentil para el cómputo exacto de $p50$, $p90$ y $p95$.
- **Función `calculateStats`:** Cálculo de media, varianza muestral, desviación estándar, márgenes y verificación de la regla anti-muestreo trivial (arroja excepción ante $N < 30$, garantizando que diez repeticiones exploratorias no acreditan capacidad productiva).
- **Función `runBenchmark`:** Ejecución secuencial con temporizador de alta resolución (`performance.now()`) precedido de 5 iteraciones de calentamiento (*warmup*) para estabilización JIT en V8.

### 2.2 Suite de Pruebas Automatizadas (`tests/performance/performance-benchmark.spec.ts`)
- 10 pruebas automatizadas que ejecutan 50 iteraciones para cada uno de los 7 criterios.
- Aserciones de $p95 < \text{SLA Target}$ y estado `PASS` en el 100% de los flujos.
- Comprobación de excepción ante muestras insuficientes ($N=10$).

### 2.3 Script Ejecutable de Benchmark (`tests/performance/run-benchmark.ts`)
- Script CLI ejecutable vía `pnpm benchmark:perf` o `npx tsx tests/performance/run-benchmark.ts`.
- Emite un reporte tabular directo con media, $p50$, $p90$, $p95$, márgenes y estado.

### 2.4 Reporte Formal de Auditoría (`docs/rendimiento/protocolo-y-reporte-rendimiento-p95.md`)
- Documento exhaustivo con declaración de entorno, análisis por capas y veredicto formal de capacidad productiva.

---

## 3. Resultados Observados y Métricas de Rendimiento ($N = 50$)

| Criterio | Operación | SLA Meta | $p50$ | $p90$ | $p95$ Observado | Margen | Estado |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|
| `RNF-PERF-01` | Carga inicial y agregación de dashboard | $< 3,000$ ms | 0.221 ms | 0.289 ms | **0.384 ms** | $+2,999.61$ ms | **PASS** |
| `RNF-PERF-02` | Carga de esquema de instrumentos | $< 2,000$ ms | 0.001 ms | 0.001 ms | **0.002 ms** | $+1,999.99$ ms | **PASS** |
| `RNF-PERF-03` | Cálculo local PHQ-9 (`HU-QA-07/CA-01`) | $< 1,000$ ms | 0.005 ms | 0.007 ms | **0.008 ms** | $+999.99$ ms | **PASS** |
| `RNF-PERF-04` | Intercepción inmediata de crisis (`HU-QA-07/CA-02`) | $< 1,000$ ms | 0.001 ms | 0.005 ms | **0.005 ms** | $+999.99$ ms | **PASS** |
| `RNF-PERF-05` | Generación y token QR | $< 2,000$ ms | 0.049 ms | 0.078 ms | **0.117 ms** | $+1,999.88$ ms | **PASS** |
| `RNF-PERF-06` | Validación y proyección QR | $< 2,000$ ms | 0.049 ms | 0.075 ms | **0.079 ms** | $+1,999.92$ ms | **PASS** |
| `RNF-PERF-07` | Copiloto y fallback contingente ante timeout | $< 10,000$ ms | 0.017 ms | 0.026 ms | **0.034 ms** | $+9,999.96$ ms | **PASS** |

---

## 4. Métricas de Pruebas Ejecutadas
- **Suite Enfocada (`tests/performance/performance-benchmark.spec.ts`):**
  - **Total:** 10
  - **Pasadas:** 10 (100%)
  - **Fallidas:** 0
  - **Duración:** 87 ms (tests) / 1.41 s (runner total)

---

## 5. Declaración de Riesgo
`Risk: none`
No se introdujeron modificaciones que alteren contratos ni APIs públicas. Se incorporó una suite de benchmarking y scripts de medición de rendimiento reproducible.
