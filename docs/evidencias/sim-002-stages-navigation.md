# CM-SIM-002 — Evidencia: Exponer recorrido y escenarios con navegación libre

**Tarea**: CM-SIM-002
**Bloque**: F4 — Simulador de Primera Visita y Checklist (Backend)
**Branch**: `feature/f4-simulator-checklist`
**Fecha**: 2026-10-29

## Resumen

Implementado módulo NestJS `SimulatorModule` con servicio y controlador que expone el recorrido del simulador de primera visita y la navegación libre por etapas/escenarios a través de endpoints REST públicos.

## Endpoints implementados

| Método | Ruta | Descripción | Auth |
|---|---|---|---|
| `GET` | `/simulator/stages` | Recorrido completo con disclaimer canónico | Público |
| `GET` | `/simulator/stages/:code` | Etapa específica por código (navegación libre) | Público |

## Criterios de aceptación verificados

| Criterio | Verificación |
|---|---|
| RF-SIM-01/CA-01 | Cada etapa tiene `hasDigitalBooking=false` → test: _"cada etapa contiene requiresInPersonRegistration=true y hasDigitalBooking=false"_ |
| RF-SIM-01/CA-02 | Cada etapa tiene `requiresInPersonRegistration=true` → mismo test |
| RF-SIM-01/CA-03 | Contenido versionado (`contentVersion` expuesto) permite actualización |
| RF-SIM-02/CA-01 | Etapas retornadas en orden canónico REGISTRATION→NURSING_TRIAGE→WAITING_ROOM→PSYCHOLOGY_CONSULTATION → test: _"retorna las 4 etapas PUBLISHED"_ |
| RF-SIM-02/CA-02 | Contenido psicoeducativo definido en CM-SIM-001 usa lenguaje sencillo y no estigmatizante |
| RF-SIM-02/CA-03 | Campo `isInstitutionalValidationPending` identifica contenido pendiente de validación → test: _"los escenarios incluyen isInstitutionalValidationPending"_ |
| RF-SIM-03/CA-01 | Escenarios con orientación concreta (campo `guidanceMarkdown`) |
| RF-SIM-03/CA-02 | Escenarios con `hasConfidentialityLimitsDisclaimer` (validado en CM-SIM-001 contracts) |
| RF-SIM-03/CA-03 | Navegación libre a cualquier etapa → test: _"permite acceder directamente a PSYCHOLOGY_CONSULTATION sin pasar por etapas previas"_ |
| RF-SIM-04/CA-01 | `isSuggestedPhraseOptional=true` en todos los escenarios → test: _"los escenarios incluyen isSuggestedPhraseOptional=true"_ |
| RF-SIM-04/CA-02 | Frases opcionales, no coercitivas (validado en contracts) |
| RF-SIM-05/CA-01 | Solo contenido PUBLISHED es retornado → test: _"excluye etapas en DRAFT, IN_REVIEW, APPROVED o ARCHIVED"_ |
| RF-SIM-05/CA-02 | Campo `isInstitutionalValidationPending` distingue explicaciones generales de políticas confirmadas |
| RF-SIM-05/CA-03 | `hasConfidentialityLimitsDisclaimer` prohíbe promesas de confidencialidad absoluta |
| HU-SIM-02/CA-01 | Recorrido completo con etapas en orden correcto → test: _"retorna las 4 etapas PUBLISHED con sus escenarios"_ |
| HU-SIM-02/CA-02 | Disclaimer canónico en respuesta prohíbe agenda digital → test verifica `disclaimer === CANONICAL_SIMULATOR_DISCLAIMER` |
| HU-SIM-03/CA-01 | Escenarios con `suggestedPhrase` opcionales y no obligatorias |
| HU-SIM-03/CA-02 | Confidencialidad con `hasConfidentialityLimitsDisclaimer` y limites legales |
| HU-SIM-05/CA-01 | Acceso directo a etapa específica → test: _"retorna una etapa específica publicada con sus escenarios cuando se accede directamente"_ |

## Métricas de pruebas

| Métrica | Valor |
|---|---|
| Tests previos (CM-SIM-001 contracts) | 15 |
| Tests nuevos (CM-SIM-002 service) | **10** |
| Tests acumulados del bloque | **25** |
| Resultado | ✅ 25/25 pass |

## Archivos afectados

- `apps/api/src/simulator/simulator.service.ts` — **Nuevo** — Service con `getStages()` y `getStageByCode()`
- `apps/api/src/simulator/simulator.controller.ts` — **Nuevo** — Controller REST público
- `apps/api/src/simulator/simulator.module.ts` — **Nuevo** — NestJS module
- `apps/api/src/simulator/index.ts` — **Nuevo** — Barrel export
- `apps/api/src/simulator/simulator.service.spec.ts` — **Nuevo** — 10 unit tests
- `apps/api/src/app.module.ts` — **Modificado** — Registra `SimulatorModule`
