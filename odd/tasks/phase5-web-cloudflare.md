# Phase 5 · Frontend on Cloudflare Workers
Branch feature/v2-b5-ui-pwa · ask-on-risk · ~90 authored lines. Vitest, vite build, next typegen+tsc, cf deploy --dry-run.
## Specs
S1. “Fase 5 — Preparar el frontend para Cloudflare. Adaptar Next.js para Cloudflare Workers. Conectar las pantallas con el nuevo backend. Configurar las variables de entorno. Verificar que compile correctamente.”
S2. “Todo manteniendo la capa gratuita.”
S3. “TERMINA TODA LA FASE 5”. Fases 6 (Brevo), 7 (credenciales) y 8 (despliegue público) quedan fuera.
## Tasks
T1 (S1,S2) inline, Risk none (additive, new files + devDeps; no deploy). Edits: apps/web/{vite.config.ts,cloudflare.config.ts,src/worker.ts,package.json,.gitignore,test/gateway-worker.spec.ts}. Evidence: vite build OK 14 routes; `pnpm typecheck` OK; gateway spec 2/2; `cf deploy --dry-run` shows env.API (menteclara-unsch-api) and env.ASSETS.
## Log
L1. 2026-12-12 “YA ESTAMOS FASE 5 … Todo manteniendo la capa gratuita.”
L2. 2026-12-12 “TERMINA TODA LA FASE 5 P MRD”.
Decisions: vinext (as AsistenciaQR); same-origin gateway via service binding, so no API URL or secret in the frontend; NEXT_PUBLIC_API_URL only applies to `next dev` rewrites.
L3. 2026-12-12 “APURATE”. Follow-up to S1 on 3d489a6. The gateway test mocked both workers. Local Miniflare with both compiled Workers reproduced HTTP 500 at /login (CommonJS schema interop) and HTTP 503 on private requests (Docker stopped).
L4. Resolved contracts from TypeScript in the web Vite configuration and restarted Docker. Vite build succeeded. Compiled web and API Workers together in Miniflare with local PostgreSQL returned /login 200 with form, /api/v1/auth/csrf 200 with token and cookie, anonymous /api/v1/auth/me 401. No account creation, authenticated cloud check or public deployment. Risk item 5, build configuration. RDD off.
