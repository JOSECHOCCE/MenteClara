# Evidencia de Tarea CM-ADM-010: Gestión de Incidentes Técnicos y Alertas de Observabilidad

## 1. Información General y Trazabilidad
- **Tarea:** `CM-ADM-010` — Gestionar incidentes y alertas técnicas
- **Bloque:** F8 — Administración y Métricas
- **Especificación (Spec S10):** "Ciclo abierto/enrevisión/mitigado/cerrado; alerta no muestra salud; asignado y tiempos conservados (CM-ADM-010)."
- **Requisitos Cubiertos:**
  - `RF-ADMIN-07/CA-01`: Un incidente puede tener estado abierto (`OPEN`), en revisión (`IN_REVIEW`), mitigado (`MITIGATED`) o cerrado (`CLOSED`).
  - `RF-ADMIN-07/CA-02`: Se conserva trazabilidad de responsable y fecha (`reportedByUserId`, `assignedToUserId`, `createdAt`, `updatedAt`, `resolvedAt`).
  - `RNF-OBS-03/CA-01`: El sistema genera alertas técnicas para fallas repetidas de autenticación, errores continuos de Gemini, picos de respuestas bloqueadas o errores de consulta QR; deduplica alertas recurrentes por huella digital técnica (`fingerprint`) incrementando el contador de ocurrencias.
  - `HU-ADMIN-05/CA-01`: Escenario: Crear incidente técnico. El administrador asigna categoría (`SECURITY`, `LLM`, `AVAILABILITY`, `DATA`, `OTHER`), severidad (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), estado inicial `OPEN` y responsable.
  - `HU-ADMIN-05/CA-02`: Escenario: Cerrar incidente técnico. Al cerrar un incidente (`CLOSED`), el sistema exige un resumen de resolución técnico (`resolutionSummary`) de al menos 5 caracteres y registra fecha, responsable y resolución.
  - `RNF-SEC-01`, `RNF-OBS-03`, `Ley N° 30947`: Salvaguarda terminante de no exposición de datos de salud mental (`assertIncidentExcludesHealthAndSecrets`), prohibiendo puntajes PHQ-9/GAD-7, diagnósticos, narrativas clínicas o secretos técnicos en las alertas.

---

## 2. Componentes Implementados

### 2.1 Contratos y Validadores de Dominio (`packages/contracts/src/administration.ts`)
1. **Enums y DTOs Tipados:**
   - `IncidentStatus`: `OPEN`, `IN_REVIEW`, `MITIGATED`, `CLOSED`.
   - `IncidentCategory`: `SECURITY`, `LLM`, `AVAILABILITY`, `DATA`, `OTHER`.
   - `IncidentSeverity`: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`.
   - `IncidentDto`, `CreateIncidentDto`, `UpdateIncidentDto`, `IncidentFilterQuery`.
2. **Máquina de Estados y Transiciones de Ciclo de Vida (`validateIncidentTransition`):**
   - Transiciones permitidas:
     - `OPEN` -> `IN_REVIEW`, `MITIGATED`, `CLOSED`.
     - `IN_REVIEW` -> `OPEN`, `MITIGATED`, `CLOSED`.
     - `MITIGATED` -> `OPEN`, `IN_REVIEW`, `CLOSED`.
     - `CLOSED` -> `OPEN` (únicamente reapertura explícita; rechaza transicionar de `CLOSED` a `IN_REVIEW` o `MITIGATED`).
   - Cierre condicional obligatorio: Al transicionar a `CLOSED`, exige `resolutionSummary` con al menos 5 caracteres; de lo contrario arroja `MissingIncidentResolutionSummaryError` (`HU-ADMIN-05/CA-02`).
3. **Salvaguarda de Exclusión de Salud y Secretos (`assertIncidentExcludesHealthAndSecrets`):**
   - Lista negra estricta `PROHIBITED_INCIDENT_HEALTH_KEYS` (phq9, gad7, depresión, ansiedad, suicidio, ideación, diagnóstico, notas clínicas, puntajes, etc.).
   - Lista negra estricta de secretos técnicos (passwordHash, jwt, tokens, privateKey, secret).
   - Arroja `IncidentHealthDataExposureError` si detecta cualquier intento de registrar datos de salud en una alerta técnica (Spec S10: "alerta no muestra salud").
4. **Validación Estricta de Payloads (`validateCreateIncidentPayload`, `validateUpdateIncidentPayload`):**
   - Límite de 250 caracteres en título (DOC-09 §12.2).
   - Verificación de enums válidos y sanitización anti-fuga en cada mutación.

### 2.2 Modelo de Persistencia en Prisma (`prisma/schema.prisma`)
- Modelo `Incident` según DOC-09 §12.2 con mapeo a tabla `incidents`:
  - `id`: UUID PK.
  - `title`: VarChar(250).
  - `description`: Text opcional.
  - `category`: VarChar(50).
  - `severity`: VarChar(50).
  - `status`: VarChar(50) default "OPEN".
  - `reportedByUserId`: VarChar(100) opcional.
  - `assignedToUserId`: VarChar(100) opcional.
  - `fingerprint`: VarChar(128) opcional para deduplicación.
  - `occurrenceCount`: Int default 1.
  - `lastOccurredAt`: Timestamptz(6) default now().
  - `resolutionSummary`: Text opcional.
  - `resolvedAt`: Timestamptz(6) opcional.
  - `createdAt`, `updatedAt`: Timestamptz(6) auditoría.
  - Índices en `status`, `category`, `severity` y `fingerprint`.

### 2.3 Servicio de Aplicación (`apps/api/src/administration/admin-incidents.service.ts`)
1. **Deduplicación Automática de Alertas Técnicas (`createIncident`):**
   - Si se proporciona un `fingerprint` y existe un incidente activo (`status !== CLOSED`) con la misma huella, incrementa `occurrenceCount += 1`, actualiza `lastOccurredAt` y eleva severidad si corresponde, evitando duplicar registros (`RNF-OBS-03/CA-01`).
   - Registra auditoría `INCIDENT_ALERT_OCCURRENCE` con metadata operativa.
2. **Creación y Asignación de Nuevos Incidentes:**
   - Registra con `reportedByUserId` del administrador autenticado, `assignedToUserId`, estado `OPEN` y evento auditable `INCIDENT_CREATED`.
3. **Actualización y Trazabilidad (`updateIncident`):**
   - Preserva de forma inmutable `createdAt` y `reportedByUserId`.
   - Registra `resolvedAt` y `resolutionSummary` al cerrar (`INCIDENT_CLOSED`).
4. **Consulta con Filtros (`listIncidents`):**
   - Filtrado por `status`, `category` y `severity`, sanitizando cada registro devuelto con `assertIncidentExcludesHealthAndSecrets`.

### 2.4 Controlador REST Administrativo (`apps/api/src/administration/admin-incidents.controller.ts`)
- Prefijo dual: `@Controller(["administration/incidents", "admin/incidents"])`.
- Control de acceso: `@UseGuards(RolesGuard)` con `@Roles(UserRole.ADMIN)` en todos los endpoints:
  - `GET /admin/incidents`: Listado filtrado.
  - `GET /admin/incidents/:id`: Detalle individual.
  - `POST /admin/incidents`: Creación o deduplicación.
  - `PATCH /admin/incidents/:id`: Transición de estado o reasignación.

---

## 3. Verificación de Pruebas Automatizadas

### 3.1 Suite de Contratos (`packages/contracts/src/administration.spec.ts`)
- **Sección 15:** Gestión de Incidentes Técnicos y Alertas de Observabilidad (CM-ADM-010).
- Total de pruebas en contratos: **87 passed (87)**.
- Tiempo de ejecución: **71 ms** (duración total 1.53s).
- Casos cubiertos:
  - Transiciones válidas del ciclo de vida (`OPEN` -> `IN_REVIEW` -> `MITIGATED` -> `CLOSED`).
  - Idempotencia en transiciones al mismo estado.
  - Rechazo de transiciones inválidas desde `CLOSED` salvo reapertura explícita a `OPEN`.
  - Exigencia estricta de `resolutionSummary` (mínimo 5 caracteres) al transicionar a `CLOSED`.
  - Detección y rechazo de fuga de términos de salud (phq9, depresión, ideación suicida, diagnósticos, etc.).
  - Detección y rechazo de fuga de secretos técnicos (passwordHash, jwt, tokens).
  - Validación de longitudes máximas y enums permitidos.

### 3.2 Suite de Backend API (`apps/api/src/administration/`)
- Total de pruebas en administración API: **84 passed (84)** en 9 archivos de test.
- Pruebas directas de la tarea:
  - `admin-incidents.service.spec.ts`: **10 tests passed**.
  - `admin-incidents.controller.spec.ts`: **6 tests passed**.
- Tiempo de ejecución: **386 ms** (duración total 4.90s).
- Casos cubiertos:
  - Creación de incidente con autor, tiempos y evento `INCIDENT_CREATED`.
  - Rechazo de términos clínicos y secretos técnicos en servicio con `BadRequestException`.
  - Deduplicación de alertas por huella digital (`fingerprint`), elevación de severidad y auditoría `INCIDENT_ALERT_OCCURRENCE`.
  - Flujo de estados completo conservando tiempos históricos y registrando `resolutionSummary` al cerrar.
  - Rechazo de cierre sin resolución y rechazo de transiciones prohibidas.
  - Búsqueda por ID y manejo de `NotFoundException`.
  - Filtrado por categoría, estado y severidad.
  - Control de acceso RBAC denegando perfiles `PSYCHOLOGIST` y permitiendo `ADMIN`.

---

## 4. Métricas de Ejecución de Pruebas (Preferencia #451)
- **Total de pruebas ejecutadas:** 171 pruebas (87 en contratos + 84 en API administración).
- **Pruebas aprobadas:** 171 pruebas (100%).
- **Pruebas fallidas:** 0.
- **Duración de ejecución de pruebas:** ~0.46s (71ms contratos + 386ms API administración en tests activos).
- **Riesgo:** `Risk: none` (código modular probado, garantías de aislamiento clínico y anti-fuga verificadas bajo TDD).

