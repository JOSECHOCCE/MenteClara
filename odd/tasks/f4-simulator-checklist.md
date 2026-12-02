# Bloque F4 — Simulador de Primera Visita y Checklist Clínico

Feature: Simulador de primera visita presencial, recorrido por etapas y escenarios versionados, eventos de avance minimizados y checklist personal privado con Anti-IDOR (Backend).
Branch: `feature/f4-simulator-checklist`

## Specs

- S1: "Vincular etapas/escenarios a versión aprobada publicada; orden encargado registro enfermería triaje espera psicología; no agenda digital (RF-SIM-01, RF-SIM-02, RF-SIM-03, HU-SIM-02, HU-SIM-03, HU-SIM-05)."
- S2: "Completar /simulator/stages y detalle/escenarios; frases opcionales y confidencialidad basada en revisión; no evaluación requerida (RF-SIM-01..05, HU-SIM-02, HU-SIM-03, HU-SIM-05)."
- S3: "Eventos idempotentes etapa consultada/escenario/recorrido sin respuestas personales; catálogo eventos permitido y agregación posterior (RF-SIM-07, RNF-SEC-04)."
- S4: "Contratos crear/listar/detalle/patch/delete, revision, ownership e ítems editables; no compartir con profesional automáticamente; StudentB denegado (RF-SIM-06, HU-SIM-04, RNF-SEC-04)."

## Tasks

- [x] **CM-SIM-001**: Modelar etapas del simulador y estados de recorrido (linked `S1`, route `inline`, commit `65465ae`)
  - _Dependencias_: CM-CNT-004
  - _Superficies_: `prisma/schema.prisma`, `packages/contracts/src/simulator.ts`, `packages/contracts/src/simulator.spec.ts`
  - _Criterios_: Modelos Prisma `SimulatorStage`, `SimulatorScenario`; enums `SimulatorStageCode`, `SimulatorScenarioCode`, `SimulatorStatus`; descargo canónico `CANONICAL_SIMULATOR_DISCLAIMER` (Ley N° 30947, prohibición categórica de agenda digital, orden presencial de llegada); validadores puros `validateSimulatorStageOrder`, `assertNoDigitalBooking`, `isStagePublishedAndActive`, `canNavigateDirectlyToStage`, `validateConfidentialityDisclaimer`, `validateSuggestedPhraseIsOptional`; seed canónico con las 4 etapas y 5 escenarios de incertidumbre (`RF-SIM-01..05`, `HU-SIM-02..05`); 15 pruebas unitarias passing.
  - _Evidencia_: [`docs/evidencias/sim-001-stages-journey-states.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sim-001-stages-journey-states.md)
- [x] **CM-SIM-002**: Exponer recorrido y escenarios con navegación libre (linked `S2`, route `inline`, commit `558ad0d`)
  - _Dependencias_: CM-SIM-001
  - _Superficies_: `apps/api/src/simulator/`, `apps/api/src/app.module.ts`
  - _Criterios_: `SimulatorModule` con `SimulatorService` y `SimulatorController`; `GET /simulator/stages` (recorrido completo público con disclaimer canónico y filtro PUBLISHED); `GET /simulator/stages/:code` (navegación libre a etapa por código, NotFoundException si no publicada); filtrado de escenarios no publicados dentro de etapas; mapeo completo a interfaces de contrato `SimulatorStagesResponseDto`, `SimulatorStageItem`, `SimulatorScenarioItem`; 10 pruebas unitarias passing (criterios RF-SIM-01..05, HU-SIM-02, HU-SIM-03, HU-SIM-05).
  - _Evidencia_: [`docs/evidencias/sim-002-stages-navigation.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sim-002-stages-navigation.md)
- [x] **CM-SIM-004**: Registrar eventos de avance con idempotencia y minimización (linked `S3`, route `inline`, commit `294933a`)
  - _Dependencias_: CM-SIM-002, CM-SEC-004
  - _Superficies_: `packages/contracts/src/simulator.ts`, `packages/contracts/src/simulator.spec.ts`, `prisma/schema.prisma`, `apps/api/src/simulator/`
  - _Criterios_: Modelo Prisma `SimulatorProgressEvent`; enums `SimulatorEventCode`, `SIMULATOR_ALLOWED_EVENT_CODES`; validadores `validateSimulatorEventPayload`, `assertAdvanceDoesNotImplyRealVisit`, `assertAggregatedMetricsDoNotExposePii`; DTO `recordSimulatorEventDtoSchema.strict()`; métodos en `SimulatorService` para `recordEvent()` (idempotente con `eventId` único y soporte anónimo/autenticado) y `getAggregatedMetrics()`; endpoints `POST /simulator/events` y `GET /simulator/metrics/aggregate`; 12 pruebas nuevas (7 contracts + 5 service) passing con 0 fallas (37 acumuladas).
  - _Evidencia_: [`docs/evidencias/sim-004-progress-events-idempotency.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sim-004-progress-events-idempotency.md)
- [x] **CM-CHK-001**: Persistir checklist personal con CRUD propio y Anti-IDOR (linked `S4`, route `inline`, commit `84a3d7a`)
  - _Dependencias_: CM-IDN-010, CM-FND-005
  - _Superficies_: `packages/contracts/src/simulator.ts`, `packages/contracts/src/simulator.spec.ts`, `packages/contracts/src/index.ts`, `prisma/schema.prisma`, `apps/api/src/simulator/`
  - _Criterios_: Modelos Prisma `SimulatorChecklist`, `SimulatorChecklistItem`; inclusión en `ResourceKind.CHECKLIST` y `ADMIN_PROHIBITED_CLINICAL_RESOURCES`; enum `ChecklistItemCategory`, `CANONICAL_CHECKLIST_SUGGESTIONS`; validadores `assertChecklistNotSharedByDefault` (`sharedWithProfessional: false`), `assertChecklistOwnership` (Anti-IDOR: StudentB denegado con 403), `validateChecklistRevision` (control de concurrencia optimista con 409 Conflict), `assertNoLlmRequiredForChecklist` (operación determinista local sin costo LLM); `ChecklistService` y `ChecklistController` con CRUD completo (`POST`, `GET /`, `GET /:id`, `PATCH /:id`, `DELETE /:id`); 20 pruebas nuevas (7 contracts + 13 service) passing con 0 fallas (57 acumuladas).
  - _Evidencia_: [`docs/evidencias/chk-001-checklist-crud-anti-idor.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/chk-001-checklist-crud-anti-idor.md)

## Log

- **L1 (Original):** "1" -> Autorización explícita para iniciar el bloque F4 (Simulador de Primera Visita y Checklist — Backend) con ejecución estricta tarea por tarea.
