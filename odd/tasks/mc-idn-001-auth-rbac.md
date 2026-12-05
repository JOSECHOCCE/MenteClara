# MC-IDN-001 — Sesión `HttpOnly` en Redis, CSRF, Rate-Limit, RBAC y `/api/v1/admin/users`

- **Feature / Bloque:** Bloque 2 (`odd/tasks/v2-b2-identity-guide.md`)
- **Topic Engram:** `odd/mc-idn-001-auth-rbac/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama:** `feature/v2-b2-identity-guide` | **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (`pnpm test` + `pnpm --filter @campusmente/api run test:integration`)
- **Líneas autoradas reales:** `2666` líneas (`31` archivos en commit `f4d02ca`: contratos Zod, puertos, dominio/aplicación, adaptadores Redis/Prisma, guards, controladores y suite HTTP/Redis/Postgres real)

## Specs

- **S1 (Contratos y Errores Globales):** Exportar en `@campusmente/contracts` los esquemas `Zod` isomórficos para facultades/escuelas UNSCH, CSRF, registro `STUDENT` (`password >= 10`, `academicCycle 1..12`), login, perfil `/auth/me` y administración `/admin/users` (cero indicadores clínicos per `RF-ADM-02 CA-01`); envolver excepciones HTTP en `ErrorEnvelopeSchema` (`statusCode`, `errorCode`, `message`, `requestId`, `timestamp`).
- **S2 (`RF-IDN-01` / `/api/v1/public/faculties`):** Exponer catálogo activo de facultades/escuelas cacheado en Redis (`3600 s`) y registro `STUDENT` normalizando correo en minúsculas, validando unicidad (`409`/`400`), escuela activa y hash `Argon2id` vía `CryptoPort`.
- **S3 (`RF-IDN-02` / `RNF-SEC-02..03`):** Emitir cookie opaca `mc_session` (`HttpOnly`, `SameSite=Lax`, `Secure` en TLS/prod) respaldada en Redis (`mc:sess:{sessionId}`, `mc:user_sess:{userId}`, TTL deslizante `7d` para `STUDENT` / `12h` para `STAFF`) y `sessions` en Postgres (`tokenHash = SHA-256`); exigir token sincronizado `X-CSRF-Token` en mutaciones (`403 CSRF_INVALID`); bloquear con `429 RATE_LIMIT_EXCEEDED` + `Retry-After` tras `5` logins fallidos consecutivos en `15` min.
- **S4 (`RF-IDN-03` / `RF-ADM-02`):** Proteger endpoints con `SessionGuard`, `CsrfGuard`, `RolesGuard` (`403 INSUFFICIENT_ROLE`), implementar `/api/v1/auth/logout`, `/logout-all` (revocación global instantánea), `/me` y `/api/v1/admin/users` (`GET`/`POST`/`PATCH` creando `PSYCHOLOGIST`/`ADMIN` y suspendiendo cuentas con revocación inmediata de sesiones en Redis + traza en `audit_logs`).

## Tasks

- [x] **MC-IDN-001**: Implementar contratos Zod, puertos hexagonales (`SessionStorePort`, `RateLimiterPort`, `IdentityRepositoryPort`), dominio/aplicación pura, adaptadores Redis/Prisma, guards, controladores y suite HTTP E2E real en Docker
  - **Linked:** `S1`, `S2`, `S3`, `S4`
  - **Dependencias:** `MC-INF-001`, `MC-INF-004`
  - **Route:** `inline + verified` (`Risk: item 2, 3 & 4` — autenticación, CSRF, hashing/sesiones, contratos públicos `@campusmente/contracts` y atomicidad ZSET/HASH en Redis)
  - **RED -> GREEN:** Rojo observado antes de implementar (`3 failed` contratos Zod; `2 failed` suites HTTP/dominio en `api`). Verde tras implementación y remediación de hallazgos: `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test` (`contracts 6/6`, `web 1/1`, `api 13/13`), `pnpm --filter @campusmente/api run test:integration` (`5` archivos, `24/24`) y verificador independiente `PASS` (`S1–S4`).
  - **Commit:** `f4d02ca`

## Log

- **L1 (2026-12-04):** `"FUE ERROR DISCULAPA, PUSHEA Y ADELANTE LOQ UE SIGUE"` — Bloque 1 integrado en `main` (`f116dd8`), creada rama `feature/v2-b2-identity-guide` y generados documentos ODD previo a escribir código o pruebas.
- **L2 (2026-12-04):** Verificador independiente (`00078133-756d-43c0-b03b-4c7b95f33b65`) aprobó `S1–S2` y reportó 2 bloqueantes + 1 nota de concurrencia; remediados en `csrf.guard.ts` (fallback limpio a `mc_csrf_sid`), `auth.controller.ts` (limpieza de `mc_session` obsoleta), `redis-session-store.adapter.ts` + `session.guard.ts` + `session-store.port.ts` (`touchSession` renueva `SADD`/`EXPIRE` sobre `mc:user_sess:{userId}`) y `redis-rate-limiter.adapter.ts` (`EVAL CONSUME_SLIDING_LUA`), cubiertos con pruebas de regresión en `identity-auth.integration.spec.ts` y confirmados `S3–S4: PASS` tras re-verificación acotada. Commit `f4d02ca`.
