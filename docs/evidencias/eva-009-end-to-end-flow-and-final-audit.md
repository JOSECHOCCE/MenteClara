# Evidencia de Implementación: CM-EVA-009 — Probar flujo completo y auditoría final

## 1. Identificación de la Tarea

| Campo | Valor |
| :--- | :--- |
| **Código** | `CM-EVA-009` |
| **Título** | Probar flujo completo y auditoría final |
| **Bloque / Sub-bloque** | F3 — Evaluaciones e Instrumentos Clínicos / Cierre y Auditoría E2E |
| **Criterios Clave** | RF-EVAL-10, RNF-AUD-01, RNF-LLM-02, S7, Ley N° 30947 |
| **Estado** | **COMPLETADO** |
| **Fecha de Ejecución** | 2026-10-29 |

---

## 2. Entorno de Ejecución y Configuración

| Parámetro | Valor de Entorno |
| :--- | :--- |
| **Monorepo** | pnpm workspace con TypeScript 5.8 |
| **Runtime Backend** | Node.js v20.x LTS / NestJS 10.x |
| **Testing Framework** | Vitest 3.2.7 con supertest |
| **Base de Datos / ORM** | PostgreSQL con Prisma 5.22 |
| **Seguridad HTTP** | Cookies `__Host-cm-session` (SameSite=Strict, Secure), `__Host-cm-csrf`, encabezado `x-csrf-token` |
| **Branch Activo** | `feature/f3-evaluations-assessments` |

---

## 3. Matriz de Verificación Caso por Caso (RF-EVAL-10, S7)

| Caso | Escenario / Prueba | Criterios Vinculados | Resultado Observado | Estado |
| :---: | :--- | :--- | :--- | :---: |
| **C01** | Consentimiento informado obligatorio previo al inicio | `HU-EVAL-01/CA-02`, `RNF-SEC-04` | Petición sin consentimiento retorna 422 `CONSENT_REQUIRED`. | **PASS** |
| **C02** | Creación de borrador con fijación inmutable de versiones | `RF-RULE-07/CA-01..02`, `HU-EVAL-01` | Genera registro `DRAFT` fijando versiones publicadas de PHQ-9, GAD-7 y reglas vigentes. | **PASS** |
| **C03** | Guardado progresivo y control de concurrencia optimista | `RF-EVAL-05`, `HU-EVAL-03`, `S2` | Upsert incremental de respuestas; incrementa `revision`; rechaza revisión desactualizada con 409 Conflict. | **PASS** |
| **C04** | Detección temprana de alerta crítica ante ítem sensible parcial | `DEC-P02`, `RF-CRISIS-01/CA-01`, `S2` | `phq9_9 > 0` en borrador parcial registra auditoría inmutable sin emitir diagnóstico prematuro. | **PASS** |
| **C05** | Descarte de borrador y control de ciclo de vida | `RF-EVAL-08`, `HU-EVAL-04`, `S3` | Soft-delete a `DISCARDED`; bloquea modificaciones posteriores; rechaza descarte de procesados (409). | **PASS** |
| **C06** | Validación de integridad y completitud en backend | `RF-EVAL-06`, `HU-EVAL-02`, `S4` | Detecta faltantes obligatorios y valores fuera de rango; opt-out complementario no bloquea envío. | **PASS** |
| **C07** | Procesamiento de envío completo válido | `RF-EVAL-07`, `RF-RULE-04`, `HU-EVAL-05`, `S5` | Retorna 201 Created con puntajes locales exactos, clasificaciones normativas y explicaciones fijadas. | **PASS** |
| **C08** | Prioridad ética estructurada ante ideación crítica | `RF-CRISIS-05`, `HU-CRISIS-01`, `DEC-P02`, `S5` | `phq9_9 > 0` transiciona a `CRISIS_ROUTED`, suprime orientación ordinaria (0 filas en DB) y lanza 422 con guía de auxilio. | **PASS** |
| **C09** | Reintentos idempotentes sobre procesadas y en crisis | `S5` | Reintentar sobre `PROCESSED` o `CRISIS_ROUTED` es determinista, no duplica resultados ni altera versiones. | **PASS** |
| **C10** | Consulta de historial personal | `RF-EVAL-09`, `HU-EVAL-06`, `S6` | `GET /assessments/my-history` lista evaluaciones cronológicas distinguiendo `CRISIS_ROUTED` (`crisisRouted: true`). | **PASS** |
| **C11** | Barreras Anti-IDOR y de Privacidad Clínica | `RNF-SEC-03`, `RNF-SEC-04`, `S6` | `StudentB` recibe 403 `OWNERSHIP_VIOLATION_IDOR`; `Admin TI` recibe 403 `CLINICAL_PRIVACY_VIOLATION`. | **PASS** |
| **C12** | Inmutabilidad de reglas históricas | `RF-RULE-07`, `S6` | La mutación o publicación posterior de nuevas versiones de reglas no altera resultados ni snapshots históricos. | **PASS** |
| **C13** | Contador de llamadas a proveedor externo LLM es CERO | `RNF-AUD-01`, `RNF-LLM-02`, `S7` | El cálculo es 100% determinista local sin consumo de tokens ni peticiones de red a modelos de lenguaje (`callsCount === 0`). | **PASS** |

---

## 4. Auditoría de Llamadas a Proveedor LLM (RNF-AUD-01, RNF-LLM-02, S7)

| Verificación | Especificación | Medición / Observación | Veredicto |
| :--- | :--- | :--- | :---: |
| **Llamadas a Gemini / OpenAI / Anthropic** | Estrictamente 0 | `providerCalls = 0` | **CUMPLIDO** |
| **Consumo de tokens en evaluación** | 0 tokens | `tokenCount = 0` | **CUMPLIDO** |
| **Dependencia de red para cálculo psicométrico** | Ninguna (cálculo puramente local) | Ejecución determinista en memoria | **CUMPLIDO** |
| **Eventos de auditoría de LLM en evaluaciones** | 0 registros de prompt / inferencia | `llmAuditEvents.length === 0` | **CUMPLIDO** |

---

## 5. Trazabilidad de Commits del Bloque F3

| Tarea | Commit Código | Commit Doc / Tareas | Descripción Resumida |
| :--- | :---: | :---: | :--- |
| **CM-EVA-001** | `33183ef` | `f63bfe8` | Modelar versiones fijadas y contratos de evaluación |
| **CM-EVA-002** | `205689d` | `559540a` | Guardar borrador progresivo y concurrencia optimista |
| **CM-EVA-003** | `1199d8b` | `5db8391` | Descartar borrador y control de ciclo de vida |
| **CM-EVA-005** | `fbf611b` | `9090207` | Validar integridad y completitud en backend |
| **CM-EVA-006** | `44310ea` | `077a1bf` | Procesar envío completo con prioridad de crisis |
| **CM-EVA-008** | `77fd200` | `d8c42d7` | Consultar historial de evaluaciones y detalle auditado |
| **CM-EVA-009** | En curso | En curso | Probar flujo completo y auditoría final de costo cero |

---

## 6. Métricas Finales de Pruebas del Bloque F3

| Métrica | Valor | Detalle |
| :--- | :---: | :--- |
| **Pruebas en `packages/contracts` (`assessment.spec.ts`)** | **20** | 20 passed (100%) |
| **Pruebas en `apps/api` (`assessment-draft.api.spec.ts`)** | **51** | 51 passed (100%) |
| **Total de pruebas exclusivas del Bloque F3** | **71** | 71 passed (100%) |
| **Pruebas de evaluación relacionadas (PHQ-9, GAD-7, Explicación)** | **27** | 27 passed (100%) |
| **Tasa de fallos** | **0%** | Cero pruebas fallidas. Cero bloqueos para cierre de F3. |

---

## 7. Risk Assessment

`Risk: none` — La tarea CM-EVA-009 consolida las pruebas de integración de extremo a extremo, la auditoría de costo cero de llamadas a proveedores de IA y la verificación formal de inmutabilidad y seguridad. No introduce cambios en el esquema ni nuevos contratos de mutación.
