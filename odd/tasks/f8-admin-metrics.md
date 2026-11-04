# Bloque F8 — Administración y Métricas
Feature: Catálogo de eventos operativos, métricas agregadas k-anónimas, exportación segura, auditoría administrativa no clínica, gestión de roles y parámetros operativos (Backend).
Branch: `feature/f8-admin-metrics`

## Specs

- S1: "Inicio directo y borrador cuentan una vez; bots/retry no inflan; ningún payload acepta texto psicológico (CM-ADM-001)."
- S2: "Lectura/repetición/eventId siguen definición de métrica; id ajeno/extra campos rechazados (CM-ADM-002)."
- S3: "Grupos9/10 y totales residuales probados; no inferir un usuario mediante filtros; sin diagnóstico poblacional (CM-ADM-003)."
- S4: "UI reproduce payload agregado; grupos ocultos no se vuelven cero; admin no obtiene detalle individual (CM-ADM-004)."
- S5: "CSV equivale al panel permitido; no identificadores/textos; exportación auditable y roles denegados (CM-ADM-005)."
- S6: "Descarga real CSV verificable; filtros fuera de catálogo rechazados; grupos suprimidos se conservan (CM-ADM-006)."
- S7: "Admin no ve cuerpo de ficha; query ajena no filtra identidad excesiva; salida sin secretos (CM-ADM-007)."
- S8: "PUT sin CSRF falla; no reactivar viejos pases; TTL distinto10080 no aplica sin decisión de alcance explícita (CM-ADM-008)."
- S9: "Cambio rol/estado auditado y corta acceso actual; secreto nunca devuelto; TTL vigente claramente siete días (CM-ADM-009)."
- S10: "Ciclo abierto/enrevisión/mitigado/cerrado; alerta no muestra salud; asignado y tiempos conservados (CM-ADM-010)."
- S11: "Reporte de sesiones de prueba con tiempos/errores/utilidad; si no hay participantes queda pendiente, nunca inventado (CM-ADM-011)."

## Tasks

- [x] **CM-ADM-001**: Crear catálogo de eventos y medidas de uso (linked `S1`, route `inline`, commit `d8c8c7b`, evidence: `docs/evidencias/adm-001-event-catalog-and-usage-metrics.md`)
- [x] **CM-ADM-002**: Registrar eventos de uso sin reidentificación (linked `S2`, route `inline`, commit `2dcfc06`, evidence: `docs/evidencias/adm-002-usage-event-capture-and-anti-idor.md`)
- [x] **CM-ADM-003**: Generar métricas agregadas por período y privacidad k-anónima (linked `S3`, route `inline`, commit `1e7c4ff`, evidence: `docs/evidencias/adm-003-k-anonymity-and-small-group-suppression.md`)
- [x] **CM-ADM-004**: Panel de visualización de métricas para administración (linked `S4`, route `inline`, commit `e3981f8`, evidence: `docs/evidencias/adm-004-aggregated-dashboard-view-model.md`)
- [x] **CM-ADM-005**: Exportar métricas agregadas en CSV/JSON con control de acceso (linked `S5`, route `inline`, commit `e27c3a0`, evidence: `docs/evidencias/adm-005-secure-auditable-csv-export.md`)
- [x] **CM-ADM-006**: Verificar descarga y formato de exportación de métricas (linked `S6`, route `inline`, commit `13ce2cc`, evidence: `docs/evidencias/adm-006-export-filters-and-accessible-download.md`)
- [ ] **CM-ADM-007**: Auditoría administrativa sin acceso a datos clínicos individuales (linked `S7`, route `inline`, commit `pending`)
- [ ] **CM-ADM-008**: Configuración de parámetros operativos y TTL de pases QR (linked `S8`, route `inline`, commit `pending`)
- [ ] **CM-ADM-009**: Gestión de roles de usuario y revocación inmediata de sesiones (linked `S9`, route `inline`, commit `pending`)
- [ ] **CM-ADM-010**: Panel de incidentes técnicos y alertas de observabilidad (linked `S10`, route `inline`, commit `pending`)
- [ ] **CM-ADM-011**: Reporte de usabilidad y métricas de adopción con usuarios piloto (linked `S11`, route `inline`, commit `pending`)

## Log

- **L1 (Original):** "AYA , ENTONCES ADELANTE PRIMERA TAREA" -> Autorización explícita para iniciar el Bloque F8 (Administración y Métricas — Backend) con ejecución estricta tarea por tarea bajo TDD, arrancando con CM-ADM-001.
- **L2 (CM-ADM-001):** Implementado el catálogo cerrado de eventos operativos (MetricEventCode) y módulos (MetricModuleCode). Idempotencia estricta mediante buildMetricEventId garantizando que inicio directo y borrador cuenten exactamente una vez (S1), y previniendo inflación de bots/reintentos. Salvaguarda de privacidad assertSafeUsageMetricPayload que prohíbe terminantemente texto psicológico, respuestas/puntajes de PHQ-9/GAD-7 y PII. Inclusión obligatoria del descargo legal de la Ley N° 30947. Modelo de persistencia UsageMetricEvent en Prisma. Servicio MetricsService y controladores MetricsController y UsageEventsController. 35 pruebas pasando (20 en contracts + 15 en api).
- **L3 (CM-ADM-002):** Implementada la captura de lectura de recursos y eventos de uso con validación estricta de referencias publicadas y propias (Anti-IDOR). Rechazo estricto de campos extra en el payload de métrica (whitelist ALLOWED_METRIC_EVENT_KEYS) y validación del formato canónico de eventId (CANONICAL_METRIC_EVENT_ID_REGEX). Deduplicación de repetición continua en lectura de recursos por ventana temporal. Prohibición de coleccionar preocupaciones o respuestas de escenarios. 43 pruebas pasando (24 contracts + 19 api).
- **L4 (CM-ADM-003):** Implementado el algoritmo canónico de k-anonimato con umbral de 10 usuarios distintos (K_ANONYMITY_THRESHOLD = 10 / DOC-22 §8). Verificada la supresión estricta en el límite de 9 (< 10) vs 10 (visible). Implementada supresión secundaria de totales residuales (RESIDUAL_DIFFERENCE_PROTECTION) que impide deducir grupos pequeños por diferencia aritmética (Total - Visibles). Supresión global cuando filtros estrechos arrojan menos de 10 usuarios, impidiendo reidentificar individuos. Inclusión del descargo legal de la Ley N° 30947. 50 pruebas pasando (29 contracts + 21 api).
- **L5 (CM-ADM-004):** Implementado el modelo de vista seguro `DashboardMetricsViewModel` y la transformación `buildDashboardMetricsViewModel` en `@campusmente/contracts`. Verificado que la UI reproduce fielmente el payload agregado (tarjetas con totales operativos, observabilidad por módulos con latencias y errores, desglose demográfico por facultades y sedes). Garantía estricta de que los grupos ocultos NO se vuelven cero bajo ninguna circunstancia, conservando las etiquetas `< 10` y `PROTEGIDO_RESIDUAL`. Verificado mediante `assertDashboardExcludesIndividualDetail` que el administrador no obtiene detalle individual, rechazando intrusiones de PII (studentId, email) y datos clínicos (phq9Score, diagnósticos). Endpoint `@Get("dashboard")` expuesto en `MetricsController` restringido con `@Roles(UserRole.ADMIN)`. 57 pruebas pasando (32 contracts + 25 api).
- **L6 (CM-ADM-005):** Implementada la exportación segura y auditable de métricas agregadas en CSV (`formatAggregatedMetricsToCsv`) con sanitización contra inyección de fórmulas (`sanitizeCsvCell` neutralizando `=`, `+`, `-`, `@`, `%`, `\t` con comilla simple según RFC 4180). Garantía estricta de equivalencia con el panel permitido: descargo obligatorio de la Ley N° 30947, aviso de k-anonimato, y desgloses demográficos donde los grupos ocultos mantienen `< 10` y `PROTEGIDO_RESIDUAL` sin volverse cero. Exclusión absoluta de identificadores personales y textos clínicos (`assertSafeUsageMetricPayload`). Integración del registro auditable en `AuditService` (`EXPORT_AGGREGATED_METRICS_CSV`) con outcome `SUCCESS`. Rutas `@Get("export.csv")` y `@Get("export")` en `MetricsController` con cabeceras `Cache-Control: no-store` y `Content-Disposition`, restringidas estrictamente a administradores (`@Roles(UserRole.ADMIN)`). 64 pruebas pasando (36 contracts + 28 api).
- **L7 (CM-ADM-006):** Verificada la descarga real de CSV (`GET /admin/metrics/export.csv` y alias `/export`) con generación de encabezados RFC 4180, cabeceras `Content-Disposition`, `Content-Type: text/csv` y `Cache-Control: no-store`. Incorporación de mensaje explícito ante períodos o filtros sin registros (`# Mensaje: Sin registros operativos para el período o filtros seleccionados.`) preservando el descargo legal de la Ley N° 30947. Rechazo estricto de filtros fuera de catálogo (`ALLOWED_METRIC_QUERY_KEYS`), módulos no autorizados y facultades/sedes inválidas con `BadRequestException`. Garantía verificada de que los grupos suprimidos (`< 10` y `PROTEGIDO_RESIDUAL`) se conservan fielmente en la descarga CSV sin revelación de datos individuales ni conversión a cero. 75 pruebas pasando (42 contracts + 33 api).



