# MC-DOM-004 — Agregador de Mapa de Calor UNSCH con k-Anonimato ($k \ge 10$), Caché Redis, CSV Seguro y `/admin/ops/overview`

- **Feature / Bloque:** Bloque 4 (`odd/tasks/v2-b4-domain-analytics.md`)
- **Topic Engram:** `odd/mc-dom-004-heatmap-kanonymity-ops/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama:** `feature/v2-b4-domain-analytics` | **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (focalizado exclusivamente en `MC-DOM-004` según regla `3.4`, seguido de compuerta global de cierre del Bloque 4 según regla `3.5`)
- **Líneas autoradas reales:** `1674` (`23a8dd6`: `13` archivos — contratos Zod `analytics.schemas.ts`, motor puro `heatmap-aggregator.engine.ts` con `K_ANONYMITY_THRESHOLD = 10`, supresión complementaria anti-diferenciación y exportador CSV anti *CSV Formula Injection*, puerto + `PrismaAnalyticsRepository`, `AnalyticsService` con caché Redis `900s`, `AdminOpsService`, controladores `AdminAnalyticsController` y `AdminOpsController` exclusivos de `ADMIN`, `AnalyticsModule` y pruebas unitaria + integración real)

## Specs

- **S1 (`RF-ADM-01`, `RNF-PRI-02` — `HeatmapAggregator` con `K_ANONYMITY_THRESHOLD = 10` y caché Redis `900s`):**
  - Agrupar por Facultad y Escuela Profesional UNSCH en ventanas `7d`, `30d` y `semester` (`180d`), aplicando el umbral estricto **`K_ANONYMITY_THRESHOLD = 10`** sobre **`COUNT(DISTINCT user_id)`** (un mismo estudiante con múltiples tamizajes cuenta como `1`), además de supresión complementaria por facultad para impedir ataques por diferenciación.
  - Si `uniqueStudents < 10`: devolver `suppressed: true` y anular (`null`) conteos, porcentajes de riesgo, promedios de las 5 dimensiones y estresores **antes** de serializar y **antes** de escribir en Redis (`TTL 900s`, clave `analytics:heatmap:v1:{window}`).
  - Exponer `GET /api/v1/admin/analytics/heatmap?window=7d|30d|semester` exclusivamente para rol `ADMIN`.
- **S2 (`RF-ADM-01 CA-02` — Exportador CSV seguro `/api/v1/admin/analytics/heatmap.csv`):**
  - Exportar la matriz del mapa de calor en `text/csv; charset=utf-8` respetando `suppressed: true` (celdas ocultas como `SUPPRESSED` / vacías para cohortes `< 10`) y neutralizando prefijos peligrosos de hojas de cálculo (`=`, `+`, `-`, `@`, `\t`, `\r`, `\n`, incluyendo espacios previos a prefijos de fórmula) con comilla simple `'` y entrecomillado RFC 4180 (`/[,"\r\n]/`) para prevenir *CSV Formula Injection*.
- **S3 (`RF-OPS-01` — Telemetría consolidada `/api/v1/admin/ops/overview` y disparo manual `/api/v1/admin/ops/backups/trigger`):**
  - Exponer en `/api/v1/admin/ops/overview` (solo `ADMIN`, cero datos clínicos individuales): estado PostgreSQL + extensión `pgvector`, estadísticas de caché Redis (`CACHE_PORT.getStats()`), salud de colas BullMQ + DLQ (`QUEUE_PORT.getQueuesHealth()`), telemetría `AI_ROUTER_PORT.getMetricsSnapshot()` e historial reciente de `backup_records`.
  - Exponer `POST /api/v1/admin/ops/backups/trigger` (con `CsrfGuard`, `202 Accepted`) encolando job `MANUAL_ADMIN` en `ops.backup` y registrando evento `ADMIN_BACKUP_TRIGGERED` en `audit_logs`.
- **S4 (Verificación real obligatoria):** Poblar en PostgreSQL 16 una escuela UNSCH con `9` estudiantes distintos evaluados y otra con `12`; comprobar que la primera devuelve `suppressed: true` con métricas ocultas en JSON, Redis y CSV, mientras la segunda expone porcentajes exactos servidos desde caché Redis; validar neutralización anti *CSV Injection*, `/api/v1/admin/ops/overview`, `/backups/trigger` (incluyendo bloqueo `403` sin CSRF y auditoría en `audit_logs`) y bloqueo `403` a `STUDENT`/`PSYCHOLOGIST`.

## Tasks

- [x] **MC-DOM-004**: Implementar contratos `analytics`, motor puro `heatmap-aggregator.engine.ts` ($k \ge 10$ + supresión complementaria + CSV seguro), repositorio Prisma, `AnalyticsService` (Redis `900s`), `AdminOpsService`, controladores `ADMIN`, `AnalyticsModule` y pruebas focalizadas unitaria + integración real
  - **Linked:** `S1`, `S2`, `S3`, `S4`
  - **Dependencias:** `MC-AI-004`, `MC-INF-001`
  - **Route:** `inline + verified` (`Risk: item 2 & 3` — garantía matemática de privacidad k-anonimato $k \ge 10$, anti *CSV Injection*, RBAC administrativo y nuevos contratos en `@campusmente/contracts`)
  - **Evidencia TDD:**
    - `RED`: `heatmap-aggregator.engine.spec.ts` (módulo ausente) + `analytics-heatmap-ops.integration.spec.ts` (`3` fallos `404 Not Found`).
    - `GREEN`: `prettier --check`, `contracts typecheck`, `api typecheck`, `eslint` (0 errores/warnings, fronteras hexagonales limpias) y `vitest` (`2/2` archivos, `6/6` pruebas: `3` unitarias + `3` integración real PostgreSQL 16 + Redis + BullMQ).
    - **Verificador Independiente (`research`, solo lectura):** primera pasada detectó 2 hallazgos bloqueantes en `S2` (`\r` faltante en entrecomillado RFC 4180 y espacios/`\n` previos a prefijos de fórmula); tras endurecer `sanitizeCsvCell`, `complementaryLeakRisk` por traslape y aserciones `403`/CSRF/`audit_logs`, la re-verificación aprobó con **`PASS` (`S1–S4`, 0 hallazgos bloqueantes)**.
  - **Commit:** `23a8dd6` (`feat(analytics): implement k-anonymous UNSCH heatmap, Redis cache, safe CSV and admin ops overview (MC-DOM-004)`)

## Log

- **L1 (2026-12-05):** `"si"` (confirmando `MC-DOM-004`) — Documento ODD y espejo completo en Engram creados antes del ciclo TDD (`RED -> GREEN -> REFACTOR`) focalizado exclusivamente en `MC-DOM-004`; al completar `MC-DOM-004` (`4/4`) se ejecutará la compuerta global de cierre del Bloque 4 (regla `3.5`).
- **L2 (2026-12-05):** Cierre de `MC-DOM-004` (`23a8dd6`, `+1674` líneas). Verificador Independiente en modo solo lectura aprobó `S1–S4` (`PASS`) tras corregir los 2 hallazgos de `S2` en `sanitizeCsvCell` (`/^(?:[\t\r\n]|[\s]*[=+\-@])/` y `/[,"\r\n]/`), añadir supresión complementaria con residuo neto en facultad y validar `403` sin CSRF + `audit_logs` en integración real. Al ejecutar la Compuerta Global del Bloque 4 se detectó contención cruzada de BD en `test:integration` en paralelo y un cuello de botella real en `PrismaScreeningRepository.createScreening` (~30 `INSERT` individuales + `updateAiJobId` extra); optimizado en `56035c1` (`createMany` atómico + `screeningId` pre-generado + `--no-file-parallelism` en `test:integration`), pasando toda la Compuerta Global con **`257/257` pruebas en verde**.
