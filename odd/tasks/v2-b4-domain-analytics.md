# Bloque 4 — Micro-Herramientas, Seguimiento Diario, Pase QR/Código y Mapa de Calor UNSCH

Feature: Construir la API de las 4 micro-herramientas interactivas de calma (con `FastTier`, `CrisisFirewall`, `EthicalOutputValidator` y cifrado `AES-256-GCM`), el *Check-in* diario en zona horaria `America/Lima` con motor de tendencias y alertas, el Pase Discreto (`AES-256-GCM`) con QR opaco + código de 6 caracteres para recepción del psicólogo, y el agregador de Mapa de Calor UNSCH con k-anonimato ($k \ge 10$), caché Redis y exportación CSV segura.
Branch: `feature/v2-b4-domain-analytics` | Delivery strategy: `ask-on-risk` | Ecosystem: `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
Test runner: `vitest` (focalizado por tarea en curso según regla `3.4`; compuerta global al cierre del bloque según regla `3.5`) | Running authored lines: `3808` (`MC-DOM-001` `1217` + `MC-DOM-002` `1065` + `MC-DOM-003` `1526`)

## Specs

- S1 (`MC-DOM-001`): Implementar `POST /api/v1/calm-tools/sessions`, `POST /api/v1/calm-tools/cognitive-reframer` (`FastTier` + `CrisisFirewall` + `CompoundAiOrchestrator` + `AES-256-GCM`) y `GET /api/v1/calm-tools/history` con aislamiento `ADMIN` (`403 CLINICAL_PRIVACY_VIOLATION`).
- S2 (`MC-DOM-002`): Implementar `POST /api/v1/checkins` (*upsert* diario `America/Lima` con nota cifrada) y `GET /api/v1/checkins/trends` (`7d`/`30d`, racha y `deteriorationAlert`).
- S3 (`MC-DOM-003`): Implementar Pase Discreto `AES-256-GCM` (`/api/v1/context-passes*` para `STUDENT` y `/api/v1/psychologist/passes/resolve|attend` para `PSYCHOLOGIST` con QR CSPRNG + código 6 caracteres `HMAC-SHA256`, rate limit y auditoría).
- S4 (`MC-DOM-004`): Implementar `HeatmapAggregator` con `K_ANONYMITY_THRESHOLD = 10` (`COUNT(DISTINCT user_id)`), caché Redis `900s`, CSV anti *CSV Injection* y `/api/v1/admin/ops/overview`.

## Tasks

- [x] **MC-DOM-001**: Implementar API de las 4 micro-herramientas interactivas de acompañamiento (linked `S1`, doc `odd/tasks/mc-dom-001-calm-tools-api.md`, route `inline + verified`, `Risk: item 1, 2 & 3`, commit `9c08eaf`)
- [x] **MC-DOM-002**: Implementar *Check-in* diario de 30s y motor de tendencias/alertas (linked `S2`, doc `odd/tasks/mc-dom-002-daily-checkins-trends.md`, route `inline + verified`, `Risk: item 1, 2 & 3`, commit `45fa8fb`)
- [x] **MC-DOM-003**: Implementar Pase Discreto `AES-256-GCM` con QR opaco + código 6 caracteres y vista del psicólogo (linked `S3`, doc `odd/tasks/mc-dom-003-context-pass-psychologist.md`, route `inline + verified`, `Risk: item 1, 2 & 3`, commit `d22cde1`)
- [ ] **MC-DOM-004**: Implementar agregador de Mapa de Calor UNSCH ($k \ge 10$), caché Redis, CSV seguro y `/admin/ops/overview` (linked `S4`, route `inline`, commit `pending`)

## Log

- **L1 (Inicio Bloque 4 - 2026-12-05):** `"inicia bloque 4"` — Creada rama `feature/v2-b4-domain-analytics` desde `feature/v2-b3-compound-ai` (`a8fea3b`, ya publicada en `origin`); generados documentos ODD de Bloque 4 y `MC-DOM-001` con espejos completos en Engram previo al ciclo TDD focalizado exclusivamente en `MC-DOM-001`.
- **L2 (Cierre `MC-DOM-001` - 2026-12-05):** Completada y verificada `MC-DOM-001` (`9c08eaf`, `1217` líneas): contratos Zod en `@campusmente/contracts`, 4 modalidades en `/api/v1/calm-tools/*` (`BREATHING`, `GROUNDING_54321` efímero, `ACADEMIC_UNBLOCKER`, `COGNITIVE_REFRAMER` con `FastTier` + `CrisisFirewall` + `CompoundAiOrchestrator` + `AES-256-GCM`), historial de efectividad y aislamiento `ADMIN 403`. Pruebas focalizadas `7/7` y verificador independiente `PASS` (`S1–S4`). Avance Bloque 4: `1/4`. Pendiente confirmación para `MC-DOM-002`.
- **L3 (Inicio `MC-DOM-002` - 2026-12-05):** `"si"` (confirmando `MC-DOM-002`) — Creado documento ODD [mc-dom-002-daily-checkins-trends.md](odd/tasks/mc-dom-002-daily-checkins-trends.md) previo al ciclo TDD focalizado exclusivamente en `MC-DOM-002`.
- **L4 (Cierre `MC-DOM-002` - 2026-12-05):** Completada y verificada `MC-DOM-002` (`45fa8fb`, `1065` líneas): *upsert* idempotente diario `America/Lima` con nota cifrada `AES-256-GCM` + `CrisisFirewall`, motor de tendencias `7d`/`30d` con racha y `deteriorationAlert`, aislamiento `ADMIN 403`. Pruebas focalizadas `8/8` y verificador independiente `PASS` (`S1–S4`). Avance Bloque 4: `2/4`. Pendiente confirmación para `MC-DOM-003`.
- **L5 (Inicio `MC-DOM-003` - 2026-12-05):** `"si"` (confirmando `MC-DOM-003`) — Creado documento ODD [mc-dom-003-context-pass-psychologist.md](odd/tasks/mc-dom-003-context-pass-psychologist.md) previo al ciclo TDD focalizado exclusivamente en `MC-DOM-003`.
- **L6 (Cierre `MC-DOM-003` - 2026-12-05):** Completada y verificada `MC-DOM-003` (`d22cde1`, `1526` líneas): Pase Discreto `AES-256-GCM` con token QR 256-bit (`SHA-256`) + código de 6 caracteres sin ambigüedad (`HMAC-SHA256`), vigencia `7 días`, resolución `PSYCHOLOGIST` con rate limit `10 req/min`, auditoría inmutable, transición atómica `ATTENDED` y bloqueo `ADMIN 403`. Pruebas focalizadas `6/6` y verificador independiente `PASS` (`S1–S4`). Avance Bloque 4: `3/4`. Pendiente confirmación para `MC-DOM-004`.
