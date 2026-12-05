# MC-DOM-003 — Pase Discreto (`AES-256-GCM`) con QR Opaco + Código de 6 Caracteres y Vista del Psicólogo

- **Feature / Bloque:** Bloque 4 (`odd/tasks/v2-b4-domain-analytics.md`)
- **Topic Engram:** `odd/mc-dom-003-context-pass-psychologist/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama:** `feature/v2-b4-domain-analytics` | **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (focalizado exclusivamente en `MC-DOM-003` según regla `3.4`)
- **Líneas autoradas reales:** `1526` (`12` archivos en commit `d22cde1`: contratos Zod `context-passes.schemas.ts` en `@campusmente/contracts`, generador criptográfico puro `context-pass-token.helper.ts`, puerto + `PrismaContextPassesRepository`, `ContextPassesService`, controladores `ContextPassesController` (`STUDENT`) y `PsychologistPassesController` (`PSYCHOLOGIST`, rate limit `10 req/min`, auditoría y `ClinicalPrivacyGuard`), `ContextPassesModule` en `AppModule` y pruebas unitaria + integración E2E real)

## Specs

- **S1 (`RF-PAS-01`, `RNF-SEC-01` — Emisión, cifrado `AES-256-GCM`, consulta activa y revocación por `STUDENT`):**
  - `POST /api/v1/context-passes` (con `SessionGuard`, `ClinicalPrivacyGuard`, `RolesGuard('STUDENT')`, `CsrfGuard`, `RequireActiveConsentGuard`): verifica propiedad del `screeningId`, revoca atómicamente cualquier pase previo `ACTIVE` del estudiante, construye y cifra el snapshot preclínico (`AES-256-GCM` con AAD `context-pass:snapshot:${passId}`), genera token QR opaco (`32 bytes` CSPRNG `base64url` → persiste solo `SHA-256`) y código de `6` caracteres sin ambigüedad (`0/O/1/I/L` excluidos → persiste solo `HMAC-SHA256` + `shortCodeHint` de 2 chars) con vigencia estricta de `7 días`, devolviendo `qrToken` y `shortCode` **por única vez**.
  - `GET /api/v1/context-passes/active`: devuelve metadatos del pase activo (o `ATTENDED` reciente para confirmar uso en el dispositivo del estudiante) sin exponer jamás `qrToken`, `shortCode` ni `encryptedClinicalSnapshot`.
  - `POST /api/v1/context-passes/:id/revoke`: revoca inmediatamente (`status = REVOKED`, `revokedAt`) y audita.
- **S2 (`RF-PAS-02`, `RNF-SEC-02` — Resolución en 10 segundos por `PSYCHOLOGIST`):**
  - `POST /api/v1/psychologist/passes/resolve` (protegido por `SessionGuard`, `ClinicalPrivacyGuard`, `RolesGuard('PSYCHOLOGIST')`, `CsrfGuard`, `RedisRateLimitGuard` a `10 req/min`): acepta `{ qrToken }` o `{ shortCode }`, rechaza con `404 PASS_NOT_FOUND_OR_INACTIVE` si no existe/revocado/atendido y `410 PASS_EXPIRED` si venció, descifra el snapshot en memoria y registra evento inmutable `CONTEXT_PASS_RESOLVED` en `audit_logs` sin PII clínica.
- **S3 (`RF-PAS-03` — Marcado `"ATTENDED"` y aislamiento `ADMIN`):**
  - `POST /api/v1/psychologist/passes/:id/attend`: transiciona atómicamente `ACTIVE` (no vencido) → `ATTENDED`, registra `attendedAt` y `attendedByPsychologistId` e impide reutilizaciones posteriores; bloquea a `ADMIN` con `403 CLINICAL_PRIVACY_VIOLATION` en rutas tanto de estudiante como de psicólogo.
- **S4 (Verificación real obligatoria):** Flujo E2E real Estudiante → Psicólogo probando resolución por `qrToken` y por `shortCode` de 6 caracteres, auditoría inmutable en `audit_logs`, transición a `ATTENDED` visible al estudiante, rechazo tras revocación (`404`) o expiración de `7 días` (`410`), rate limit (`429`) y bloqueo `403 CLINICAL_PRIVACY_VIOLATION` a `ADMIN`.

## Tasks

- [x] **MC-DOM-003**: Implementar contratos `context-passes`, generador criptográfico puro, repositorio Prisma, `ContextPassesService`, controladores `STUDENT`/`PSYCHOLOGIST`, `ContextPassesModule` y pruebas focalizadas unitaria + E2E real
  - **Linked:** `S1`, `S2`, `S3`, `S4`
  - **Dependencias:** `MC-AI-004`, `MC-DOM-002`
  - **Route:** `inline + verified` (`Risk: item 1, 2 & 3` — criptografía CSPRNG/HMAC/`AES-256-GCM` sobre snapshots clínicos, control de acceso multi-rol/rate limit anti-enumeración y nuevos contratos en `@campusmente/contracts`)
  - **Evidencia `RED -> GREEN`:** `RED` observado (`2 failed (2), 3 failed (3)`); `GREEN` focalizado (`contracts build`, `prettier --check`, `contracts/api typecheck`, `eslint` sobre los 12 archivos y `vitest run src/modules/context-passes/domain/context-pass-token.helper.spec.ts test/integration/context-passes.integration.spec.ts` → `2 passed (2)`, `6 passed (6)`). Dictamen independiente (`MC-DOM-003 Independent Verifier`, `b113b6c9`): **`PASS`** en `S1–S4` (`0` bloqueadores, `6/6`).
  - **Commit:** `d22cde1`

## Log

- **L1 (2026-12-05):** `"si"` (confirmando `MC-DOM-003`) — Documento ODD y espejo completo en Engram creados antes del ciclo TDD (`RED -> GREEN -> REFACTOR`) focalizado exclusivamente en `MC-DOM-003`.
- **L2 (Cierre `MC-DOM-003` - 2026-12-05):** Commit `d22cde1` (`12` archivos, `1526+`). Comprobaciones focalizadas de `MC-DOM-003` (`contracts build`, `prettier`, `contracts/api typecheck`, `eslint`, `context-pass-token.helper.spec` `3/3`, `context-passes.integration.spec` `3/3`) en verde + dictamen independiente `PASS` (`0` bloqueadores) en `S1–S4`. Compuerta global diferida al cierre del Bloque 4 (`4/4`, regla `3.5`). Pendiente confirmación explícita para `MC-DOM-004`.
