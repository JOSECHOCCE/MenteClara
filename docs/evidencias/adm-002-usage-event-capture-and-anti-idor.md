# Evidencia de Tarea CM-ADM-002: Capturar Lectura de Recursos y Preparación

## 1. Información General y Trazabilidad
- **Tarea:** `CM-ADM-002` — Capturar lectura de recursos y preparación
- **Bloque:** F8 — Administración y Métricas
- **Especificación (Spec S2):** "Lectura/repetición/eventId siguen definición de métrica; id ajeno/extra campos rechazados (CM-ADM-002)."
- **Requisitos Cubiertos:**
  - `RF-SIM-07/CA-01`: Las métricas no revelan contenido personal ni identidad individual a administradores no autorizados.
  - `RF-ADMIN-03/CA-01`: Los indicadores no muestran respuestas individuales ni permiten reidentificar fácilmente a un estudiante.
  - `RF-ADMIN-03/CA-02`: El período de consulta se puede seleccionar.
  - `RF-ADMIN-03/CA-03`: Las métricas señalan que no equivalen a diagnóstico poblacional.
  - `HU-ADMIN-03/CA-01`: Visualizar métricas por período.
  - `HU-ADMIN-03/CA-02`: Protección de identidad: no recibe nombres, correos, textos libres ni respuestas individuales.

---

## 2. Componentes Implementados

### 2.1 Contratos y Validación de Dominio (`packages/contracts/src/administration.ts`)
1. **Rechazo Estricto de Campos Extra (S2: 'extra campos rechazados'):**
   - Whitelist cerrada `ALLOWED_METRIC_EVENT_KEYS` (`eventId`, `eventCode`, `module`, `source`, `entityId`, `actorHash`, `facultyCode`, `campus`, `metadata`, `occurredAt`).
   - Cualquier parámetro no reconocido en el payload produce rechazo inmediato con error descriptivo.
2. **Definición Canónica de `eventId` (S2: 'eventId sigue definición de métrica'):**
   - Validación mediante expresión regular canónica `CANONICAL_METRIC_EVENT_ID_REGEX` (`/^evt_[a-f0-9]{32,64}$/`).
   - Si el cliente envía un identificador con formato arbitrario o malformado, es rechazado.
3. **Idempotencia de Lectura/Repetición (S2: 'Lectura/repetición siguen definición'):**
   - Para `RESOURCE_ACCESSED`, `buildMetricEventId` genera una ventana horaria automática si no viene provista, de modo que recargas o lecturas sucesivas del mismo recurso por el mismo usuario consolidan en el mismo `eventId`.

### 2.2 Servicio Backend y Salvaguardas Anti-IDOR (`apps/api/src/administration/`)
1. **Validación de Referencia Publicada (`RESOURCE_ACCESSED`):**
   - `MetricsService.recordUsageEvent` comprueba en base de datos que el recurso referenciado exista y cuente con al menos una versión en estado `PUBLISHED`.
   - Recursos inexistentes o que solo existen en estado borrador (`DRAFT`) son rechazados con `BadRequestException`.
2. **Control Anti-IDOR y Rechazo de Identificadores Ajenos (`PREPARATION_SHEET_CREATED`):**
   - Cuando un estudiante envía métricas de preparación con `entityId`, se verifica contra la base de datos que la ficha pertenezca a su identidad autenticada (`sheet.userId === context.userId`).
   - Todo intento de atribuir métricas sobre la ficha de otro estudiante es bloqueado con `BadRequestException`.
3. **No Colección de Preocupaciones ni Respuestas Clínicas:**
   - Se ratifica la inspección de `assertSafeUsageMetricPayload` y whitelist estricta, impidiendo recolectar cualquier texto psicológico o respuestas de escenarios del simulador.
4. **Controladores:**
   - `UsageEventsController` (`POST /usage-events`): extrae `@CurrentUser()`, deriva automáticamente el hash anónimo (`createAnonymizedActorHash`) y delega con contexto de usuario.
   - `MetricsController` (`POST /administration/metrics/events`): admite la misma validación estricta para telemetría administrativa.

---

## 3. Pruebas y Verificación

### 3.1 Contratos (`packages/contracts/src/administration.spec.ts`)
- **Total:** 24 pruebas unitarias pasando al 100%.
- Casos de Spec S2 cubiertos:
  - Rechazo de campos extra o propiedades no reconocidas.
  - Rechazo de `eventId` que no siga el formato canónico `evt_<hash>`.
  - Aceptación de `eventId` generado legítimamente.
  - Deduplicación determinista de lecturas continuas por actor y ventana.

### 3.2 Backend API (`apps/api/src/administration/`)
- **Total:** 19 pruebas unitarias pasando al 100%.
  - `metrics.service.spec.ts` (16 pruebas):
    - Rechazo de campos extra.
    - Rechazo de `eventId` ajeno al formato canónico.
    - Éxito al referenciar recurso formalmente publicado.
    - Rechazo al referenciar recurso en borrador o inexistente.
    - Éxito al referenciar ficha de preparación propia.
    - Rechazo estricto (Anti-IDOR) al intentar referenciar ficha ajena.
    - Deduplicación de lecturas repetidas de un recurso (segunda llamada retorna `duplicated: true` y conteo en BD se mantiene en 1).
  - `metrics.controller.spec.ts` (3 pruebas):
    - Inyección y propagación de contexto de usuario autenticado en `POST /usage-events` y `POST /administration/metrics/events`.

---

## 4. Métricas de Ejecución
- **Total de pruebas ejecutadas:** 43
- **Pruebas pasadas:** 43
- **Pruebas fallidas:** 0
- **Duración acumulada de pruebas:** ~130ms de ejecución de pruebas (~3.3s contracts, ~11.1s api)

---

## 5. Veredicto y Conclusión
- **Estado de Tarea:** **COMPLETADO (100%)**
- **Cumplimiento de Spec S2:** **100% CUMPLIDO**.
- **Referencias:** Validadas contra estado publicado y pertenencia propia.
- **Campos Extra:** Terminantemente rechazados.
- **Identificadores Ajenos:** Bloqueados con Anti-IDOR.
