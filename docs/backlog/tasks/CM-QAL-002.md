# CM-QAL-002 — Medir rendimiento con protocolo reproducible

Bloque: F9. Estado inicial: **COMPLETADO**. Evidencia: [qal-002-reproducible-performance-and-p95-metrics.md](../../evidencias/qal-002-reproducible-performance-and-p95-metrics.md), [protocolo-y-reporte-rendimiento-p95.md](../../rendimiento/protocolo-y-reporte-rendimiento-p95.md).

## Preparación

Dependencias: [CM-EVA-009](CM-EVA-009.md), [CM-PSY-006](CM-PSY-006.md), [CM-LLM-011](CM-LLM-011.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [HU-QA-07](../../05-historias-de-usuario-campusmente.md), [RNF-PERF-01](../../03-requisitos-no-funcionales-campusmente.md), [RNF-PERF-02](../../03-requisitos-no-funcionales-campusmente.md), [RNF-PERF-03](../../03-requisitos-no-funcionales-campusmente.md), [RNF-PERF-04](../../03-requisitos-no-funcionales-campusmente.md), [RNF-PERF-05](../../03-requisitos-no-funcionales-campusmente.md), [RNF-PERF-06](../../03-requisitos-no-funcionales-campusmente.md), [RNF-PERF-07](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Declarar dispositivo/red/DB/carga/concurrencia/clock; medir p95 y distinguir cálculo de UI; todos umbrales DOC03 y progreso LLM.

## Verificación de aceptación

Informe muestra muestras suficientes y p95<metas o bloqueos; diez repeticiones exploratorias no acreditan capacidad productiva.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-PERF-01/CA-01 | La página inicial autenticada debería cargar contenido esencial en menos de **3 segundos** en condiciones de red normal de demostración y dispositivo de gama media. |
| RNF-PERF-02/CA-01 | Las pantallas de evaluación deberán estar listas para interacción en menos de **2 segundos** después de la navegación interna, salvo interrupción de red. |
| RNF-PERF-03/CA-01 | El cálculo local de puntajes y reglas deberá completarse en menos de **1 segundo** después de confirmar una evaluación válida. |
| RNF-PERF-04/CA-01 | Ante una regla crítica, la pantalla de crisis deberá mostrarse en menos de **1 segundo** después de recibir/procesar la respuesta, sin esperar al LLM. |
| RNF-PERF-05/CA-01 | La generación del pase y código QR deberá finalizar en menos de **2 segundos** en condiciones normales. |
| RNF-PERF-06/CA-01 | La validación y visualización de un pase QR válido debería completarse en menos de **2 segundos**, excluyendo el tiempo humano de autenticación o escaneo. |
| RNF-PERF-07/CA-01 | El sistema debería mostrar una respuesta del copiloto o un estado de progreso en menos de **10 segundos**. Si se excede ese tiempo, deberá mostrar una alternativa o mensaje de reintento seguro. |
| HU-QA-07/CA-01 | Escenario: Medición de evaluación Dado que el sistema opera en ambiente de demostración Cuando un estudiante confirma una evaluación válida Entonces el cálculo local termina en menos de un segundo. |
| HU-QA-07/CA-02 | Escenario: Medición de crisis Dado que se activa una regla crítica Cuando el sistema procesa la respuesta Entonces la pantalla de crisis aparece en menos de un segundo. |

## Superficies de edición propuestas

- `tests/performance/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

- **Estado:** COMPLETADO.
- **Evidencias registradas:**
  - [qal-002-reproducible-performance-and-p95-metrics.md](../../evidencias/qal-002-reproducible-performance-and-p95-metrics.md)
  - [protocolo-y-reporte-rendimiento-p95.md](../../rendimiento/protocolo-y-reporte-rendimiento-p95.md)
- **Suite de pruebas:** `tests/performance/performance-benchmark.spec.ts` (10 pruebas pasadas).
- **Muestras reproducibles:** $N = 50$ iteraciones por criterio con warmup y monotonic clock.
- **Veredicto:** ACREDITADA (100% de criterios con $p95 < \text{SLA Target}$).
- **Criterios cubiertos:** RNF-PERF-01 a RNF-PERF-07, HU-QA-07/CA-01, HU-QA-07/CA-02.
- **Riesgo:** `Risk: none`.
