# MC-IDN-003 — Módulo de Guía Visual Paso a Paso de Bienestar UNSCH con CDN y *Cache-Aside*

- **Feature / Bloque:** Bloque 2 (`odd/tasks/v2-b2-identity-guide.md`)
- **Topic Engram:** `odd/mc-idn-003-guide-cdn-cache/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama:** `feature/v2-b2-identity-guide` | **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (focalizado por tarea en curso según regla `3.4`)
- **Líneas autoradas reales:** `1268` líneas (`13` archivos en commit `e421d47`: contratos Zod, política pura de imagen, puerto y repositorio Prisma, `GuideService`, controladores público/`ADMIN`, `GuideModule` y suite HTTP/Redis/Postgres/S3 focalizada en `MC-IDN-003`)

## Specs

- **S1 (Contratos `@campusmente/contracts`):** Definir esquemas Zod isomórficos para `GuideStepItemSchema`, `PublicGuideStepsResponseSchema`, `PublicGuideStatusResponseSchema`, `UpdateGuideStatusRequestSchema`, `PutGuideStepsRequestSchema` (pasos con `stepNumber` y `slug` únicos en payload) y `UploadGuideImageResponseSchema` (`imageKey`, `imageCdnUrl`, `contentType`, `sizeBytes`, `cacheControl`).
- **S2 (`RF-GUI-01`, `RF-GUI-02`, `RNF-PERF-02` — Lecturas públicas con *Cache-Aside* Redis):** Exponer `GET /api/v1/public/guide/steps` (solo pasos publicados ordenados por `stepNumber`, caché Redis `mc:cache:guide:steps:v1` con TTL `3600s` vía `CachePort`) y `GET /api/v1/public/guide/status` (estado operativo de Psicopedagogía UNSCH, caché Redis `mc:cache:guide:status:v1` con TTL `300s`).
- **S3 (`RF-GUI-03 CA-01` — Subida segura S3/R2 desde `ADMIN`):** Exponer `POST /api/v1/admin/guide/upload-image` protegido con `SessionGuard`, `CsrfGuard`, `RolesGuard` (`@Roles('ADMIN')`), aceptando `multipart/form-data` (`file`), validando firma mágica binaria (`PNG`/`JPEG`/`WebP`) y límite $\le 5\text{ MB}$ (`400 VALIDATION_ERROR` si falla), subiendo vía `StoragePort.uploadPublicAsset` al prefijo `public/guide/steps/...` con `Cache-Control: immutable` y registrando acción `GUIDE_IMAGE_UPLOADED` en `audit_logs`.
- **S4 (`RF-GUI-03 CA-02` — Administración de estado/pasos e invalidación inmediata):** Exponer `PUT /api/v1/admin/guide/status` y `PUT /api/v1/admin/guide/steps` (`ADMIN` + CSRF), permitiendo crear, actualizar y reordenar pasos sin colisiones de unicidad, persistiendo `audit_logs` (`GUIDE_STATUS_UPDATED`, `GUIDE_STEPS_UPDATED`) con `ipHash` HMAC e invalidando de inmediato `mc:cache:guide:*` (`CachePort.delByPrefix('guide:')`) para que la siguiente lectura pública refleje el contenido actualizado.

## Tasks

- [x] **MC-IDN-003**: Implementar contratos Zod, política pura de imagen, puerto y repositorio `PrismaGuideRepository`, `GuideService` (Cache-Aside + S3), controladores público y administrativo, pruebas unitarias y suite HTTP/Postgres/Redis/S3 real focalizada en `MC-IDN-003`
  - **Linked:** `S1`, `S2`, `S3`, `S4`
  - **Dependencias:** `MC-IDN-001`, `MC-INF-001`, `MC-INF-003`
  - **Route:** `inline + verified` (`Risk: item 1, 2 & 3` — reemplazo transaccional de `wellness_guide_steps`, endpoints `ADMIN` con CSRF/RBAC + subida binaria a `StoragePort` y contratos públicos `@campusmente/contracts`)
  - **RED -> GREEN:** Rojo observado antes de implementar (`2 failed` contratos + `guide-image.policy.spec` módulo ausente + `404` en `guide-cdn-cache.integration`). Verde tras implementación y ajuste S3 efímero (`task-2066` + verificador `df5e481c`): `prettier --check`, `typecheck` (`contracts` y `api`), `eslint`, `guide-contracts.spec.ts` (`3/3`), `guide-image.policy.spec.ts` (`2/2`) y `guide-cdn-cache.integration.spec.ts` (`2/2` en PostgreSQL 16 + Redis 7 + S3 HTTP). Suite global reservada para cierre de bloque (regla `3.5`).
  - **Commit:** `e421d47`

## Log

- **L1 (2026-12-04):** `"comit continua"` — Commit `83bfcd2` registró la regla `.agents/rules/gentle-odd-workflow.md`; creados documento ODD y espejo completo en Engram previo a pruebas `RED -> GREEN` focalizadas exclusivamente en `MC-IDN-003`.
- **L2 (2026-12-04):** Verificador independiente (`df5e481c-9a45-4660-8f46-eb46aa530707`) emitió dictamen **`PASS` en `S1–S4`** con `0` bloqueantes bajo pruebas focalizadas exclusivamente en `MC-IDN-003` (observaciones no bloqueantes: límite Multer `MAX_IMAGE_UPLOAD_BYTES` responde HTTP `413` antes de `GuideService`, cobertura unitaria de tamaño en `guide-image.policy.spec.ts`; caso negativo CSRF omitido explícitamente en `guide-cdn-cache` por cobertura previa). Commit `e421d47`.
