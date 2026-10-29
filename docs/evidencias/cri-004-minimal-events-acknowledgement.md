# Evidencia de Implementación: CM-CRI-004 — Registrar eventos y acknowledgement mínimos

## 1. Identificación de la Tarea

| Campo | Valor |
| :--- | :--- |
| **Código** | `CM-CRI-004` |
| **Título** | Registrar eventos y acknowledgement mínimos |
| **Bloque / Sub-bloque** | F2 — Contenido, Reglas y Crisis / Sub-bloque C: Protocolo de Crisis y Seguridad Inmediata |
| **Criterios Clave** | RF-CRISIS-06/CA-01..03, HU-CRISIS-04/CA-01, RNF-AUD-03, RNF-PRI-04, DEC-P02, Ley N° 30947 |
| **Estado** | **COMPLETADO** |
| **Fecha de Ejecución** | 2026-10-28 |

---

## 2. Resumen de lo Implementado

Se implementó el ciclo de vida de persistencia y trazabilidad mínima de eventos de crisis y confirmación técnica de visualización:

1. **Esquema de Persistencia Prisma (`prisma/schema.prisma`):**
   - Nuevo modelo relacional `CrisisEvent` mapeado a la tabla `crisis_events`:
     * `id`: Identificador UUID v4 inmutable.
     * `userId`: Identificador del usuario (estudiante) con relación `User.crisisEvents`.
     * `triggerSource`: `STRUCTURED_PHQ9_ITEM9`, `FREE_TEXT_INTERCEPTION`, `MANUAL_HELP_BUTTON`.
     * `ruleCode`: Código de la regla que activó la pantalla prioritaria.
     * `protocolCode` y `protocolVersion`: Protocolo presentado al estudiante.
     * `status`: `TRIGGERED`, `ACKNOWLEDGED`, `SAFE_RESOURCE_ROUTED`.
     * `acknowledgedAt`: Timestamp de la confirmación técnica.
     * Índices optimizados en `[userId, status]`, `[createdAt]` y `[triggerSource]`.
   - **Minimización de Datos Estricta (RF-CRISIS-06/CA-01, RNF-PRI-04):**
     * Prohibición absoluta de almacenar texto libre, narrativa o respuestas del usuario.

2. **Contratos Puros de Dominio (`packages/contracts/src/crisis.ts`):**
   - Enums: `CrisisTriggerSource`, `CrisisEventStatus`.
   - Interfaces: `CrisisEvent`, `CreateCrisisEventPayload`, `AcknowledgeCrisisEventPayload`, `AcknowledgeCrisisEventResponse`.
   - Validador `validateCrisisEventPayload`: Verifica campos requeridos y rechaza terminantemente payloads con claves narrativas (`narrative`, `text`, `freeText`, etc.).
   - Salvaguarda ética `clinicalResolution: false` (`DEC-P02`): El acknowledgement confirma visualización técnica y bajo ninguna circunstancia afirma resolución o alta clínica del caso.

3. **Servicio y Controlador API NestJS (`apps/api/src/crisis/`):**
   - DTOs Zod estrictos en [crisis-event.dto.ts](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/crisis/dto/crisis-event.dto.ts) con `.strict()` para rechazar campos no autorizados.
   - [CrisisEventService](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/crisis/crisis-event.service.ts):
     * `createCrisisEvent`: Registra el evento técnico y emite auditoría inmutable `CRISIS_EVENT_TRIGGERED` sin contenido sensible.
     * `acknowledgeCrisisEvent`: Verifica Anti-IDOR (`OWNERSHIP_VIOLATION_IDOR`), actualiza estado a `ACKNOWLEDGED` o `SAFE_RESOURCE_ROUTED`, fija timestamp y emite auditoría `CRISIS_EVENT_ACKNOWLEDGED`.
     * `getMyRecentEvents`: Consulta aislada de eventos propios del estudiante autenticado.
   - [CrisisEventController](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/crisis/crisis-event.controller.ts):
     * `POST /crisis/events`: Creación técnica de evento.
     * `POST /crisis/events/:id/acknowledge`: Confirmación de visualización.
     * `GET /crisis/events/my-recent`: Historial reciente propio.
   - Integración modular en [CrisisModule](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/crisis/crisis.module.ts).

---

## 3. Matriz de Cumplimiento de Criterios

| Criterio | Exigencia | Implementación y Verificación |
| :--- | :--- | :--- |
| **RF-CRISIS-06/CA-01** | Evento contiene fecha, tipo de regla y estado técnico, sin contenido innecesario | Modelo `CrisisEvent` solo persiste metadatos estructurados. Zod `.strict()` y validador de dominio bloquean cualquier campo narrativo. |
| **RF-CRISIS-06/CA-02** | Acceso al evento está restringido | Endpoint `POST /crisis/events/:id/acknowledge` y `GET /crisis/events/my-recent` exigen sesión y aplican regla Anti-IDOR (403 si `event.userId !== user.id`). |
| **RF-CRISIS-06/CA-03** | No se expone en métricas públicas con riesgo de reidentificación | Los eventos quedan confinados al dominio interno y de auditoría técnica. |
| **HU-CRISIS-04/CA-01** | Registro técnico al presentar pantalla prioritaria sin guardar texto sensible | Registra `triggerSource`, `ruleCode`, `protocolCode` y timestamps. Auditoría no contiene frases críticas. |
| **DEC-P02** | Acknowledge no marca resolución clínica | Respuesta retorna formalmente `clinicalResolution: false` y mensaje explícito distinguiendo visualización técnica de atención médica profesional. |

---

## 4. Métricas Canónicas de Pruebas

| Métrica | Cantidad | Detalle |
| :--- | :---: | :--- |
| **Pruebas previas** | **753** | Monorepo base acumulado hasta CM-CRI-003 (+12 skipped) |
| **Pruebas nuevas** | **13** | 4 en contracts (`crisis.spec.ts`), 9 en integración API (`crisis-events.api.spec.ts`) |
| **Total acumulado** | **766** | 183 en `@campusmente/contracts` + 583 en `@campusmente/api` (+12 skipped en API = 778 total) |
| **Resultado** | **100% PASS** | 0 fallos, 0 errores, suites focalizadas en 1.33s y 1.11s |

---

## 5. Archivos Creados / Modificados

- `prisma/schema.prisma`: Añadido modelo `CrisisEvent` y relación `crisisEvents` en `User`.
- `packages/contracts/src/crisis.ts`: Añadidos enums `CrisisTriggerSource`, `CrisisEventStatus`, interfaces `CrisisEvent`, `CreateCrisisEventPayload`, `AcknowledgeCrisisEventResponse` y validador `validateCrisisEventPayload`.
- `packages/contracts/src/crisis.spec.ts`: 4 pruebas unitarias de validación y rechazo de narrativa sensible.
- `apps/api/src/crisis/dto/crisis-event.dto.ts`: DTOs validados con Zod para creación y confirmación de eventos.
- `apps/api/src/crisis/crisis-event.service.ts`: Servicio con minimización de datos, Anti-IDOR y auditoría.
- `apps/api/src/crisis/crisis-event.controller.ts`: Endpoints `/crisis/events`, `/crisis/events/:id/acknowledge`, `/crisis/events/my-recent`.
- `apps/api/src/crisis/crisis.module.ts`: Declaración y exportación de controlador y servicio.
- `apps/api/src/crisis/index.ts`: Re-exportación de los nuevos artefactos.
- `apps/api/test/crisis-events.api.spec.ts`: 9 pruebas de integración API con validación de autenticación, CSRF, Anti-IDOR, descarte de narrativa sensible y auditoría.
- `docs/evidencias/cri-004-minimal-events-acknowledgement.md`: Este documento de evidencia.

---

## 6. Risk Assessment

`Risk: item 1 (Data or irreversible effects)` — Se agregó el modelo de persistencia `CrisisEvent` a Prisma para registrar la trazabilidad técnica mínima de auxilio inmediato. La migración es puramente aditiva y respeta de forma estricta el principio de minimización de datos (sin almacenar texto narrativo ni datos clínicos patologizantes).
