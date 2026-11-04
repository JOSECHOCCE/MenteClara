# Evidencia de Tarea CM-ADM-001: Catálogo de Eventos y Medidas de Uso

## 1. Información General y Trazabilidad
- **Tarea:** `CM-ADM-001` — Crear catálogo de eventos y medidas de uso
- **Bloque:** F8 — Administración y Métricas
- **Especificación (Spec S1):** "Inicio directo y borrador cuentan una vez; bots/retry no inflan; ningún payload acepta texto psicológico (CM-ADM-001)."
- **Requisitos Cubiertos:**
  - `RF-ADMIN-03/CA-01`: Los indicadores no muestran respuestas individuales ni permiten reidentificar fácilmente a un estudiante.
  - `RF-ADMIN-03/CA-02`: El período de consulta se puede seleccionar (`startDate` a `endDate`).
  - `RF-ADMIN-03/CA-03`: Las métricas señalan que no equivalen a diagnóstico poblacional (Ley N° 30947).
  - `RNF-OBS-02/CA-01`: Medición agregada de volumen, errores por módulo y latencia técnica.
  - `HU-ADMIN-03/CA-01`: Visualización de métricas por período para administración.
  - `HU-ADMIN-03/CA-02`: Protección de identidad: no recibe nombres, correos, textos libres ni respuestas individuales.

---

## 2. Componentes Implementados

### 2.1 Contratos de Dominio (`packages/contracts/src/administration.ts`)
1. **Catálogo Estable de Eventos (`MetricEventCode`):**
   - `ASSESSMENT_STARTED`, `ASSESSMENT_COMPLETED`
   - `RESOURCE_ACCESSED`, `SIMULATOR_ACCESSED`, `PREPARATION_SHEET_CREATED`
   - `QR_PASS_GENERATED`, `QR_PASS_CONSULTED`, `QR_PASS_REVOKED`, `QR_PASS_ATTENDED`
   - `COPILOT_INTERACTION_RECORDED`, `COPILOT_CRISIS_INTERCEPTED`, `SYSTEM_MODULE_ERROR`
2. **Módulos del Sistema (`MetricModuleCode`):**
   - `ASSESSMENT`, `SIMULATOR`, `LIBRARY`, `PREPARATION`, `QR`, `COPILOT`, `SYSTEM`
3. **Idempotencia y Conteo Único (`buildMetricEventId`):**
   - Generación determinista con SHA-256 (`cm_metric:${eventCode}:${normalizedKey}:${periodWindow}`).
   - Para `ASSESSMENT_STARTED`, tanto `source: DRAFT` como `source: DIRECT` derivan de la misma entidad física (`assessmentId`), garantizando que cuenten exactamente una vez.
   - Reintentos de red, bots o refrescos de pantalla generan el mismo `eventId` y son deduplicados.
4. **Guarda de Seguridad y Privacidad Estricta (`assertSafeUsageMetricPayload`):**
   - Inspección recursiva de propiedades y valores.
   - Prohíbe terminantemente PII (`email`, `fullName`, `phone`, `dni`, `studentId`, `userId`).
   - Prohíbe respuestas o scores de instrumentos psicométricos (`answers`, `itemResponses`, `phq9`, `gad7`, `scores`, `score`, `severity`).
   - Prohíbe textos clínicos, narrativas o motivos de consulta (`concerns`, `questions`, `goals`, `clinicalNotes`, `diagnosis`, `freeText`, `symptoms`, o patrones textuales diagnósticos como F41/F32/suicidio).
   - Lanza `ProhibitedMetricPayloadError` ante cualquier transgresión.
5. **Cláusula de Descargo Legal (`NON_CLINICAL_POPULATION_DISCLAIMER`):**
   - *"Estas métricas corresponden al uso y volumen operativo de la plataforma y no constituyen diagnóstico epidemiológico ni poblacional de salud mental conforme a la Ley N° 30947."*
   - Requerida e inyectada en todo resumen agregado.
6. **Filtro de Período y Anonimización del Actor:**
   - `validateMetricSummaryQuery`: valida `startDate` y `endDate` en formato ISO 8601 con `startDate <= endDate`.
   - `createAnonymizedActorHash`: cálculo unidireccional salted SHA-256 que permite conteo de usuarios únicos k-anónimos sin retener identificadores directos.

### 2.2 Persistencia en Prisma (`prisma/schema.prisma`)
- Modelo `UsageMetricEvent`:
  - `eventId` (`event_id`): `VarChar(128) @unique` para deduplicación física.
  - `eventCode`, `module`, `source`, `actorHash`, `facultyCode`, `campus`, `metadata`.
  - Cero llaves foráneas hacia `User` o registros clínicos.
  - Cero columnas de texto abierto o respuestas de cuestionarios.

### 2.3 Módulo Backend de Administración (`apps/api/src/administration/`)
- `MetricsService`:
  - `recordEvent`: ingesta validada e idempotente; retorna `duplicated: true` si el `eventId` ya existe sin duplicar registros.
  - `getAggregatedSummary`: consulta agregada por rango de fechas y filtros opcionales; calcula totales por evento, métricas por módulo (errores, latencia media), conteo de usuarios únicos y adjunta el descargo de la Ley N° 30947.
- `MetricsController`:
  - `POST /administration/metrics/events`: registro de telemetría operativa.
  - `GET /administration/metrics/summary`: protegido para rol `ADMIN`.
- `UsageEventsController`:
  - `POST /usage-events`: ingesta pública/operativa para clientes autenticados.

---

## 3. Pruebas y Verificación

### 3.1 Contratos (`packages/contracts/src/administration.spec.ts`)
- **Pruebas ejecutadas:** 20 pruebas unitarias pasando al 100%.
- **Casos cubiertos:**
  - Catálogo cerrado de 12 eventos y 7 módulos.
  - Rechazo de códigos inventados o no autorizados.
  - Idempotencia: draft y direct start de evaluación producen idéntico `eventId`.
  - Determinismo contra bots y reintentos de red.
  - Bloqueo inmediato de PII (nombres, emails, DNIs).
  - Bloqueo inmediato de respuestas psicométricas y puntajes.
  - Bloqueo inmediato de textos clínicos, notas o motivos de consulta (incluso anidados).
  - Presencia obligatoria del descargo conforme a la Ley N° 30947.
  - Validación de rango de fechas (`startDate <= endDate`).
  - Hashing determinista irreversible de actor.

### 3.2 Backend API (`apps/api/src/administration/` & `prisma-schema-mapping.spec.ts`)
- **Pruebas ejecutadas:** 15 pruebas unitarias pasando al 100%.
  - `metrics.service.spec.ts`: 8 pruebas (ingesta, deduplicación de reintentos, conteo único draft vs direct, rechazo de textos clínicos, cálculo de totales y observabilidad).
  - `metrics.controller.spec.ts`: 3 pruebas (rutas de eventos y resumen administrativo).
  - `prisma-schema-mapping.spec.ts`: 4 pruebas (incluyendo verificación del modelo físico `UsageMetricEvent` sin PII ni textos prohibidos).

---

## 4. Métricas de Ejecución
- **Total de pruebas ejecutadas:** 35
- **Pruebas pasadas:** 35
- **Pruebas fallidas:** 0
- **Duración acumulada de pruebas:** ~250ms (ejecución focalizada ~1-3s total)

---

## 5. Veredicto y Conclusión
- **Estado de Tarea:** **COMPLETADO (100%)**
- **Cumplimiento de Spec S1:** **100% CUMPLIDO**.
- **Idempotencia:** Garantizada a nivel de contrato y persistencia con `eventId` único.
- **Privacidad:** Cero texto psicológico, cero respuestas individuales y cero PII permitidas en el payload de métricas.
