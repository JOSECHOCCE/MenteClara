# MC-DOM-002 — *Check-in* Diario de 30 Segundos y Motor de Tendencias / Alertas

- **Feature / Bloque:** Bloque 4 (`odd/tasks/v2-b4-domain-analytics.md`)
- **Topic Engram:** `odd/mc-dom-002-daily-checkins-trends/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama:** `feature/v2-b4-domain-analytics` | **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (focalizado exclusivamente en `MC-DOM-002` según regla `3.4`)
- **Líneas autoradas reales:** `1065` (`11` archivos en commit `45fa8fb`: contratos Zod `checkins.schemas.ts` en `@campusmente/contracts`, motor puro `checkin-trends.engine.ts` (`America/Lima`, racha, promedios `7d`/`30d` y `deteriorationAlert`), puerto + `PrismaCheckinsRepository`, `CheckinsService` con `AES-256-GCM` + `CrisisFirewall`, controlador `/api/v1/checkins*` con `ClinicalPrivacyGuard`, `CheckinsModule` en `AppModule` y pruebas unitaria + integración real)

## Specs

- **S1 (`RF-CHK-01` — *Upsert* diario idempotente `POST /api/v1/checkins`):** Registrar una vez por día calendario en zona horaria **`America/Lima`** (`checkin_date`) los tres indicadores en escala `1..5` (`moodScore`, `sleepScore`, `academicLoadScore`) y una nota breve opcional (`<= 200` chars) sanitizada, evaluada por `CrisisFirewall` y cifrada en reposo con `AES-256-GCM`. Reenviar en el mismo día calendario en Perú realiza *upsert* idempotente sobre `(user_id, checkin_date)`.
- **S2 (`RF-CHK-02` — Motor determinista de tendencias `GET /api/v1/checkins/trends`):** Calcular en dominio puro la serie temporal (`window=7d|30d`), promedios móviles (`mood`, `sleep`, `academicLoad`), racha activa (`currentStreakDays`, `longestStreakDays`) y la alerta determinista `deteriorationAlert` cuando existan $\ge 4$ días calendario consecutivos recientes con ánimo o sueño crítico ($\le 2/5$), sugiriendo proactivamente un nuevo tamizaje o consultar la Guía Visual de Bienestar UNSCH.
- **S3 (Privacidad clínica y aislamiento `ADMIN`):** Proteger `/api/v1/checkins*` con `SessionGuard`, `ClinicalPrivacyGuard` (`403 CLINICAL_PRIVACY_VIOLATION` a `ADMIN` antes de `RolesGuard`), `RolesGuard` (`STUDENT`) y `CsrfGuard` en `POST`; nunca exponer `shortNoteEncrypted` en las respuestas REST.
- **S4 (Verificación real obligatoria):** Sembrar serie temporal real en PostgreSQL 16 y comprobar idempotencia del *upsert* en el mismo día `America/Lima`, cifrado `AES-256-GCM` de la nota, cálculo exacto de racha y promedios (`7d`/`30d`), disparo preciso de `deteriorationAlert` (falso con 3 días críticos, verdadero con 4 días consecutivos críticos), intercepción de crisis en nota y bloqueo `ADMIN 403`.

## Tasks

- [x] **MC-DOM-002**: Implementar contratos `checkins`, motor puro `checkin-trends.engine.ts`, repositorio Prisma, `CheckinsService`, `CheckinsController`, `CheckinsModule` y pruebas focalizadas unitaria + integración real
  - **Linked:** `S1`, `S2`, `S3`, `S4`
  - **Dependencias:** `MC-IDN-004`
  - **Route:** `inline + verified` (`Risk: item 1, 2 & 3` — cifrado clínico `AES-256-GCM` en `daily_checkins`, aislamiento `ADMIN`/`CrisisFirewall` y nuevos contratos en `@campusmente/contracts`)
  - **Evidencia `RED -> GREEN`:** `RED` observado (`2 failed (2)`); `GREEN` focalizado (`contracts build`, `prettier --check`, `contracts/api typecheck`, `eslint` sobre los 11 archivos y `vitest run src/modules/checkins/domain/checkin-trends.engine.spec.ts test/integration/checkins-trends.integration.spec.ts` → `2 passed (2)`, `8 passed (8)`). Verificador independiente (`cde2b055`) pidió cubrir explícitamente `averages` y ventana `30d` vs `7d` en integración; tras agregarlo, re-verificación independiente: **`PASS`** en `S1–S4` (`0` bloqueadores, `8/8`).
  - **Commit:** `45fa8fb`

## Log

- **L1 (2026-12-05):** `"si"` (confirmando `MC-DOM-002`) — Documento ODD y espejo completo en Engram creados antes del ciclo TDD (`RED -> GREEN -> REFACTOR`) focalizado exclusivamente en `MC-DOM-002`.
- **L2 (Cierre `MC-DOM-002` - 2026-12-05):** Commit `45fa8fb` (`11` archivos, `1065+`). Comprobaciones focalizadas de `MC-DOM-002` (`contracts build`, `prettier`, `contracts/api typecheck`, `eslint`, `checkin-trends.engine.spec` `5/5`, `checkins-trends.integration.spec` `3/3` cubriendo `7d` vs `30d`, promedios exactos, racha, *upsert* idempotente `America/Lima`, cifrado `AES-256-GCM`, crisis y `ADMIN 403`) en verde + re-verificación independiente `PASS` en `S1–S4`. Compuerta global diferida al cierre del Bloque 4 (`4/4`, regla `3.5`). Pendiente confirmación explícita para `MC-DOM-003`.
