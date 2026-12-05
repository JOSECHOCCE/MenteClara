# MC-DOM-001 — API de las 4 Micro-Herramientas Interactivas de Acompañamiento

- **Feature / Bloque:** Bloque 4 (`odd/tasks/v2-b4-domain-analytics.md`)
- **Topic Engram:** `odd/mc-dom-001-calm-tools-api/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama:** `feature/v2-b4-domain-analytics` | **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (focalizado exclusivamente en `MC-DOM-001` según regla `3.4`)
- **Líneas autoradas reales:** `1217` (`11` archivos en commit `9c08eaf`: contratos Zod `calm-tools.schemas.ts` en `@campusmente/contracts`, helper puro `cognitive-reframer.helper.ts`, puerto + `PrismaCalmToolsRepository`, `CalmToolsService` con `CrisisFirewall` + `CompoundAiOrchestrator` `FAST` + `AES-256-GCM`, controlador `/api/v1/calm-tools/*` con `ClinicalPrivacyGuard`, `CalmToolsModule` en `AppModule` y suites unitaria + integración HTTP real)

## Specs

- **S1 (`RF-CAL-01`, `RF-CAL-02`, `RF-CAL-04` — Persistencia de sesiones `/api/v1/calm-tools/sessions`):** Soportar las modalidades `BREATHING` (`4-4-4-4` / `4-7-8`), `GROUNDING_54321` (con modo efímero opcional `ephemeralMode: true` que omite persistir texto reflexivo) y `ACADEMIC_UNBLOCKER` (descomposición en `3` micro-acciones de `15..25` minutos marcables), registrando `preDistressLevel`/`postDistressLevel` (`1..10`), `durationSeconds`, `screeningId` propio opcional y cifrando `structuredPayloadEncrypted` en `AES-256-GCM` cuando corresponda.
- **S2 (`RF-CAL-03` — Reestructurador Cognitivo en 3 pasos `/api/v1/calm-tools/cognitive-reframer`):** Evaluar primero `CrisisFirewall` sobre situación y pensamiento automático; si detecta ideación autolítica, abortar inmediatamente la llamada IA (`0` llamadas al gateway), registrar auditoría y devolver protocolo oficial `113` op. 5 / `106` / Bienestar UNSCH. Si no hay crisis, invocar `CompoundAiOrchestrator.generateEthicallyValidated` en tier `FAST` (`CognitiveReframerAiOutputSchema` + guía socrática determinista de fallback), cifrar el payload reflexivo en `AES-256-GCM` y persistir en `calm_tool_sessions`.
- **S3 (Historial y efectividad `/api/v1/calm-tools/history` + aislamiento clínico):** Devolver sesiones propias ordenadas por `createdAt DESC` sin exponer `structuredPayloadEncrypted`, junto al resumen de herramientas practicadas y reducción promedio de malestar (`preDistressLevel - postDistressLevel`); bloquear a `ADMIN` con `403 CLINICAL_PRIVACY_VIOLATION` (`ClinicalPrivacyGuard` antes de `RolesGuard`).
- **S4 (Verificación real obligatoria):** Pruebas HTTP reales contra PostgreSQL 16 + Redis 7 + Gateway `FAST` efímero para las 4 modalidades verificando persistencia, modo efímero de grounding, cifrado `AES-256-GCM` del ejercicio cognitivo, intercepción inmediata de crisis con `0` llamadas IA, historial de efectividad y bloqueo `ADMIN 403`.

## Tasks

- [x] **MC-DOM-001**: Implementar contratos `calm-tools`, helper de dominio, repositorio Prisma, `CalmToolsService`, `CalmToolsController`, `CalmToolsModule` y pruebas focalizadas unitaria + integración HTTP real
  - **Linked:** `S1`, `S2`, `S3`, `S4`
  - **Dependencias:** `MC-AI-005`, `MC-IDN-004`
  - **Route:** `inline + verified` (`Risk: item 1, 2 & 3` — cifrado clínico `AES-256-GCM` en `calm_tool_sessions`, intercepción de crisis + aislamiento `ADMIN` y nuevos contratos en `@campusmente/contracts`)
  - **Evidencia `RED -> GREEN`:** `RED` observado (`2 failed (2), 4 failed (4)`); `GREEN` focalizado (`contracts build`, `prettier --check`, `contracts/api typecheck`, `eslint` sobre los 11 archivos de `MC-DOM-001` y `vitest run src/modules/calm-tools/domain/cognitive-reframer.helper.spec.ts test/integration/calm-tools.integration.spec.ts` → `2 passed (2)`, `7 passed (7)` en `1.34s`). Dictamen independiente (`MC-DOM-001 Independent Verifier`, `66dde5ea`): **`PASS`** en `S1–S4` (`0` bloqueadores, `7/7`).
  - **Commit:** `9c08eaf`

## Log

- **L1 (2026-12-05):** `"inicia bloque 4"` — Documento ODD y espejo completo en Engram creados antes del ciclo TDD (`RED -> GREEN -> REFACTOR`) focalizado exclusivamente en `MC-DOM-001`.
- **L2 (Cierre `MC-DOM-001` - 2026-12-05):** Commit `9c08eaf` (`11` archivos, `1217+`). Comprobaciones focalizadas de `MC-DOM-001` (`contracts build`, `prettier`, `contracts/api typecheck`, `eslint`, `cognitive-reframer.helper.spec` `3/3`, `calm-tools.integration.spec` `4/4`) en verde + dictamen independiente `PASS` (`0` bloqueadores) en `S1–S4`. Compuerta global diferida al cierre del Bloque 4 (`4/4`, regla `3.5`). Pendiente confirmación explícita para `MC-DOM-002`.
