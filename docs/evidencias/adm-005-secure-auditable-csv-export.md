# Evidencia de Tarea CM-ADM-005: Exportación CSV Protegida, Auditable y Sanitizada

## 1. Información General y Trazabilidad
- **Tarea:** `CM-ADM-005` — Exportar CSV protegido y auditable
- **Bloque:** F8 — Administración y Métricas
- **Especificación (Spec S5):** "CSV equivale al panel permitido; no identificadores/textos; exportación auditable y roles denegados (CM-ADM-005)."
- **Requisitos Cubiertos:**
  - `RF-ADMIN-05/CA-01`: La exportación excluye identificadores personales y textos libres.
  - `RF-ADMIN-05/CA-02`: El sistema registra la exportación en auditoría append-only.
  - `RNF-PRI-07/CA-01`: Cero nombres, correos o respuestas individuales en archivos generados.
  - `RNF-PRI-07/CA-02`: Grupos pequeños conservan etiquetas de supresión y no se vuelven cero.
  - `HU-ADMIN-06/CA-01`: Administrador solicita exportación CSV filtrada; contiene únicamente datos agregados permitidos y genera registro de auditoría.

---

## 2. Componentes Implementados

### 2.1 Contratos de Exportación CSV (`packages/contracts/src/administration.ts`)
1. **Sanitización contra Inyección de Fórmulas (`sanitizeCsvCell`):**
   - Mitigación rigurosa de CSV Injection / Formula Injection para Excel, Calc y Google Sheets.
   - Si una celda inicia con `=`, `+`, `-`, `@`, `\t`, `\r` o `%`, se neutraliza anteponiendo una comilla simple (`'`).
   - Formateo estándar RFC 4180: escape de comillas dobles (`""`) y delimitación de celdas con comas o saltos de línea.
2. **Generador Canónico `formatAggregatedMetricsToCsv`:**
   - **Equivalencia estricta con el panel permitido:**
     - Cláusula de descargo legal de la Ley N° 30947.
     - Aviso de privacidad k-anónima (Ley N° 29733 / DOC-22 §8).
     - Resumen ejecutivo con fechas, total de usuarios y estado de supresión poblacional.
     - Totales cerrados por evento operativo (`MetricEventCode`).
     - Observabilidad de módulos con eventos, errores y latencia promedio (`MetricModuleCode`).
     - Desgloses demográficos por facultad y sede aplicando k-anonimato.
   - **Garantía Regla S5 (Grupos ocultos no se vuelven cero):**
     - Grupos con $< 10$ usuarios mantienen supresión primaria (`< 10`, `PRIMARY_SMALL_GROUP`).
     - Grupos con supresión secundaria mantienen `PROTEGIDO_RESIDUAL`, `RESIDUAL_DIFFERENCE_PROTECTION`.
     - Ningún grupo oculto se convierte en `0` o `"0"`.
   - **Garantía Regla S5 (Sin identificadores ni textos libres):**
     - Invoca `assertSafeUsageMetricPayload` antes de generar el archivo; rechaza cualquier payload que contenga PII o contenido clínico.

### 2.2 Endpoint y Servicio Backend (`apps/api/src/administration/`)
1. **Servicio `MetricsService.exportAggregatedMetricsCsv`:**
   - Resuelve el resumen agregado k-anónimo llamando a `getAggregatedSummary`.
   - Genera el contenido CSV protegido.
   - **Auditoría obligatoria (`AuditService` / `prisma.auditEvent`):**
     - Registra evento con `action: "EXPORT_AGGREGATED_METRICS_CSV"`, `entityType: "METRICS_EXPORT"`, `outcome: "SUCCESS"`.
     - Almacena en metadatos el rango de fechas, formato CSV y total de usuarios consultados sin exponer datos personales.
   - Retorna `{ csv, filename: "metricas_agregadas_<start>_a_<end>.csv", summary }`.
2. **Controlador `MetricsController`:**
   - Soporta `@Get("export.csv")` y `@Get("export")`.
   - Soporta rutas unificadas `/administration/metrics` y `/admin/metrics`.
   - Cabeceras de seguridad estrictas:
     - `Cache-Control: no-store, no-cache, must-revalidate` (evita persistencia en cachés intermedias).
     - `Content-Type: text/csv; charset=utf-8`.
     - `Content-Disposition: attachment; filename="..."`.
   - **Control de Acceso (Roles denegados):**
     - Restringido con `@Roles(UserRole.ADMIN)`; roles no autorizados (STUDENT, PSYCHOLOGIST, etc.) o usuarios anónimos son rechazados con HTTP 403 Forbidden.

---

## 3. Pruebas y Verificación

### 3.1 Pruebas en Contratos (`packages/contracts/src/administration.spec.ts`)
- **Suite:** `10. Tarea CM-ADM-005: Exportación CSV segura, sanitización contra inyección y equivalencia al panel (Spec S5)`
  - *Sanitización de fórmulas:* neutraliza `=`, `+`, `-`, `@`, `%`, `\t` anteponiendo comilla simple.
  - *Equivalencia al panel y esquema estable:* verifica presencia de descargo Ley N° 30947, secciones de resumen, eventos, módulos y demografía.
  - *Grupos ocultos no-cero:* valida que facultades y sedes suprimidas muestren `< 10` y `PROTEGIDO_RESIDUAL`, jamás `0`.
  - *Sin PII:* valida que no existan identificadores personales ni textos libres y rechaza payloads impuros.
- **Resultado:** 36 pruebas pasando al 100%.

### 3.2 Pruebas en Backend API (`apps/api/src/administration/`)
- **Controlador (`metrics.controller.spec.ts`):**
  - Verifica cabeceras `Content-Type`, `Cache-Control: no-store`, `Content-Disposition`.
  - Verifica passthrough de contexto de usuario para auditoría.
  - 5 pruebas pasando al 100%.
- **Servicio (`metrics.service.spec.ts`):**
  - Verifica generación del archivo con nombre determinista (`metricas_agregadas_YYYY-MM-DD_a_YYYY-MM-DD.csv`).
  - Verifica registro del evento de auditoría en `AuditService` (`EXPORT_AGGREGATED_METRICS_CSV`).
  - Verifica que los grupos con $< 10$ usuarios conserven `< 10` y que la protección residual se mantenga sin revelar conteos exactos.
  - 23 pruebas pasando al 100%.

---

## 4. Métricas de Ejecución
- **Total de pruebas en bloque de administración:** 64 pruebas.
- **Pruebas aprobadas:** 64 (100%).
- **Pruebas fallidas:** 0.
- **Tiempo de ejecución enfocado:** ~26.4s total (contracts: ~7.5s, api: ~18.9s).
