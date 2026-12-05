# MC-INF-003 — `StoragePort`, `S3StorageAdapter` (R2/S3/MinIO + CDN) y Validador Binario de Imágenes

- **Feature / Bloque:** Bloque 1 (`odd/tasks/v2-b1-infrastructure.md`)
- **Topic Engram:** `odd/mc-inf-003-s3-storage/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama y Commit:** `feature/v2-b1-infrastructure` (`3a0398e`)
- **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (`pnpm test` + `pnpm --filter @campusmente/api run test:integration`) | **Líneas autoradas:** `+1050 / -1` excl. `pnpm-lock.yaml` (`302` líneas)

## Specs

- **S1 (`MC-INF-003`):** `"ADELANTE"` — Implementar puerto hexagonal puro `StoragePort` (`uploadPublicAsset`, `uploadPrivateObject`, `getPrivateObjectStream`, `deleteObject`, `listPrivateObjects`), validador binario de firmas mágicas (`PNG`/`JPEG`/`WebP` `<= 5 MB`, rechazo de ejecutables/SVG/MIME spoofing), y adaptador `S3StorageAdapter` (`@aws-sdk/client-s3`) con aislamiento `public/` (`Cache-Control: public, max-age=31536000, immutable` + CDN) vs `private/` (`private, no-store`), bloqueo de *path traversal* y verificación HTTP S3 real con firma `AWS4-HMAC-SHA256`.

## Tasks

- [x] **MC-INF-003**: Implementar `StoragePort`, `validateImageBinary`, `S3StorageAdapter`, `StorageModule` y pruebas S3 reales
  - **Linked:** `S1`
  - **Dependencias:** `MC-004`
  - **Route:** `inline + verified` (`Risk: item 2 & 5` — guardia de seguridad binario contra uploads falsificados/traversal y nueva dependencia `@aws-sdk/client-s3` `^3.1184.0`)
  - **Superficies:** `apps/api/package.json`, `apps/api/src/core/ports/storage.port.ts`, `apps/api/src/infrastructure/storage/image-magic-bytes.validator.ts`, `apps/api/src/infrastructure/storage/image-magic-bytes.validator.spec.ts`, `apps/api/src/infrastructure/storage/s3-storage.adapter.ts`, `apps/api/src/infrastructure/storage/storage.module.ts`, `apps/api/src/app.module.ts`, `apps/api/test/integration/s3-storage.integration.spec.ts`
  - **TDD / Evidencia:** Aplicado ciclo `RED -> GREEN -> REFACTOR`: escritas primero `image-magic-bytes.validator.spec.ts` y `s3-storage.integration.spec.ts` observando fase `RED` (`4.82 s`); implementado el adaptador; detectado y corregido error real del SDK `@aws-sdk/client-s3` en streams `Readable` (`Invalid value "undefined" for header "x-amz-decoded-content-length"`) mediante `collectReadableToBuffer`; superados `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test` (`10/10`, incl. `4/4` validador), `test:integration` (`15/15`, incl. `4/4` S3 HTTP real) y verificador independiente (`PASS`)
  - **Commits:** `3a0398e`, `7b8375e` (registro ODD)

## Log

- **L1 (2026-12-04):** Usuario autorizó `"ADELANTE"`. Se instaló `@aws-sdk/client-s3` y se observó fase `RED` antes de implementar el puerto y adaptador.
- **L2 (2026-12-04):** Corregida normalización de streams `Readable` -> `Buffer` para `PutObjectCommand` garantizando `ContentLength` y firmas SigV4 reales.
- **L3 (2026-12-04):** Aprobado por verificador independiente (`PASS`); commit `3a0398e` y cierre ODD `7b8375e`.
- **L4 (2026-12-04):** Creado documento ODD individual por tarea (`odd/tasks/mc-inf-003-s3-storage.md`) con espejo completo en Engram.
