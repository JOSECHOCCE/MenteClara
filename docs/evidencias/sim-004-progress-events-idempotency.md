# CM-SIM-004 — Evidencia: Registrar consultas del simulador minimizadas con idempotencia

**Tarea**: CM-SIM-004  
**Bloque**: F4 — Simulador de Primera Visita y Checklist Clínico (Backend)  
**Branch**: `feature/f4-simulator-checklist`  
**Fecha**: 2026-10-29  
**Estado**: COMPLETADO  

---

## 1. Resumen de Implementación

En cumplimiento de la especificación **S3** (RF-SIM-07, RNF-SEC-04) y el contrato consolidado (DOC-22 §109), se implementó el sistema de eventos de avance y consulta del simulador de primera visita bajo principios estrictos de **idempotencia** y **minimización de datos**.

1. **Catálogo Restringido de Eventos**:
   - `STAGE_VIEWED`: Consulta o visualización de una etapa del recorrido.
   - `SCENARIO_VIEWED`: Consulta o visualización de un escenario de incertidumbre.
   - `JOURNEY_STARTED`: Inicio de recorrido libre o guiado por el simulador.
   - `JOURNEY_COMPLETED`: Finalización del recorrido interactivo.
   - Se prohíben categóricamente eventos ajenos o que simulen reservas de citas.

2. **Minimización de Datos y Privacidad (RF-SIM-07/CA-01, RNF-SEC-04)**:
   - Prohibición estricta de texto libre, respuestas personales o síntomas de salud (`notes`, `healthData`, `freeText`, `text`, `answers`, `symptoms`, `comments`, etc.).
   - Validación pura en `@campusmente/contracts` con `validateSimulatorEventPayload()` y en API con `recordSimulatorEventDtoSchema.strict()`.
   - El avance en el simulador no implica reserva de cita médica presencial ni agenda digital inexistente (`assertAdvanceDoesNotImplyRealVisit()`).

3. **Idempotencia por `eventId`**:
   - Reintento con el mismo identificador único `eventId` retorna el evento existente (`idempotent: true`) sin duplicar registros en base de datos.
   - Eventos nuevos retornan `idempotent: false`.

4. **Métricas Agregadas Anónimas**:
   - Endpoint `GET /simulator/metrics/aggregate` protegido para roles autorizados (`ADMIN`, `CLINICAL_REVIEWER`, `PSYCHOLOGIST`).
   - Retorna exclusivamente totales agregados por código de evento, etapa y escenario.
   - Función validadora `assertAggregatedMetricsDoNotExposePii()` que certifica la ausencia de correos, nombres, IDs de usuario o respuestas individuales en las métricas.

5. **Modelo de Persistencia**:
   - Modelo Prisma `SimulatorProgressEvent` con índice único en `eventId`, índices en `eventCode`, `userId` y `stageCode`.

---

## 2. Superficies Modificadas

| Superficie | Tipo | Descripción |
|---|---|---|
| `packages/contracts/src/simulator.ts` | Modificado | Enums `SimulatorEventCode`, `SIMULATOR_ALLOWED_EVENT_CODES`, lista `PROHIBITED_SIMULATOR_EVENT_FIELDS`, interfaces `SimulatorProgressEventItem`, `RecordSimulatorEventInput`, `SimulatorAggregatedMetricsDto`, y validadores puros `validateSimulatorEventPayload`, `assertAdvanceDoesNotImplyRealVisit`, `assertAggregatedMetricsDoNotExposePii`. |
| `packages/contracts/src/simulator.spec.ts` | Modificado | 7 pruebas unitarias de contratos puros para eventos e idempotencia. |
| `prisma/schema.prisma` | Modificado | Modelo `SimulatorProgressEvent` y relación en `User`. |
| `apps/api/src/simulator/dto/simulator-event.dto.ts` | Nuevo | Esquema Zod `recordSimulatorEventDtoSchema.strict()` y tipo DTO. |
| `apps/api/src/simulator/simulator.service.ts` | Modificado | Métodos `recordEvent()` (idempotente) y `getAggregatedMetrics()`. |
| `apps/api/src/simulator/simulator.controller.ts` | Modificado | Endpoints `POST /simulator/events` y `GET /simulator/metrics/aggregate`. |
| `apps/api/src/simulator/simulator.service.spec.ts` | Modificado | 5 pruebas unitarias para servicio y controlador. |
| `apps/api/src/simulator/index.ts` | Modificado | Exportación de DTOs del módulo. |

---

## 3. Criterios de Aceptación y Verificación

| Criterio | Estado | Evidencia |
|---|---|---|
| **RF-SIM-07/CA-01** (Privacidad en métricas) | ✅ VERIFICADO | `assertAggregatedMetricsDoNotExposePii()` y test `agrega métricas de etapas y escenarios sin exponer datos personales ni identidades`. |
| **RNF-SEC-04** (Minimización estricta) | ✅ VERIFICADO | Test `prohíbe estrictamente campos con texto libre o respuestas personales de salud` y `recordSimulatorEventDtoSchema.strict()`. |
| **Idempotencia por eventId** | ✅ VERIFICADO | Test `reintenta con el mismo eventId y retorna idempotent=true sin duplicar en BD`. |
| **Avance sin visita médica real** | ✅ VERIFICADO | `assertAdvanceDoesNotImplyRealVisit()` rechaza eventos de citas o colas virtuales. |
| **Soporte anónimo y autenticado** | ✅ VERIFICADO | Test `admite eventos anónimos registrando userId=null cuando no hay sesión activa`. |

---

## 4. Métricas de Pruebas

Conforme a la preferencia de workspace #451:

| Métrica | Valor |
|---|---|
| **Pruebas previas (CM-SIM-001 + CM-SIM-002)** | 25 |
| **Pruebas nuevas de esta tarea (CM-SIM-004)** | 12 (7 en contracts + 5 en service) |
| **Total acumulado del bloque F4** | 37 |
| **Resultado de ejecución** | ✅ **37/37 PASARON (0 fallas)** |

---

## 5. Risk Assessment

`Risk: item 1 (data or irreversible effects)` — Se agregó el modelo de persistencia `SimulatorProgressEvent` con unicidad en `eventId` y relaciones opcionales con `User`. Los cambios son puramente aditivos y no mutan tablas ni registros existentes.
