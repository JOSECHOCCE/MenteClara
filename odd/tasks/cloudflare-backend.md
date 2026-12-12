# Cloudflare backend · MenteClara
Branch feature/v2-b5-ui-pwa · ask-on-risk · estimated 270 authored lines. Vitest, cf dry-run and SQL checks.
## Specs
S1. “adelante” in response to “adaptar el backend a Cloudflare Workers y conectarlo con Neon mediante Hyperdrive.” Preserve “todo debe ser gratuitamente en capa gratuita, vamos hacer por partes”.
S2. “recuerda la minima cantidad de etst”. Check connection, anonymous public routes and rejection of unsupported routes. No public release.
S3. “por que parcialmente, te doy autorización lcompleta para que termines cada fase sin desviarte del obejetivo” in response to the named read-only role and Hyperdrive authorization.
## Tasks
- T1 [S1,S2,S3] Inline, verified. Isolated Hyperdrive path to the existing Neon demo, caching disabled. Independent verification for credentials.
- T2 [S1,S2] Inline, verified locally. Worker adapter, public routes and runtime boundary. Verify before exposing any private routes. Independent verification for dependencies.
## Log
L1. adelante
L2. Scope is the first Cloudflare backend stage. CPU feasibility of native Argon2id and replacement of Redis gate private routes. No paid upgrades. Single author for the shared connection and worker configuration. Baseline a82591f050707da37543380410371d6dfd3ac908. RDD off globally.
L3. T1 blocked by automatic approval review before execution. Needs precise consent for a new mc_public_reader login, four public SELECT grants and a separate menteclara-neon Hyperdrive. Billing endpoint returned 403. No resources created.
L4. T2 RED missing worker module. GREEN two Vitest cases including local PostgreSQL, TypeScript and cf 1.1.0 dry-run passed (63.46 KiB gzip, placeholder binding). Independent review found no blockers. CLI 0.15 expected obsolete output v0. Native Node Argon2id sample 281 ms CPU is not a Workers measurement. Keep private routes on NestJS. RDD disabled/unmanaged.
L5. T2 commit c33658c, 213 authored lines excluding generated lockfile. T1 awaits explicit authorization. No push or deployment.
L6. 2026-12-12 “por que parcialmente, te doy autorización lcompleta para que termines cada fase sin desviarte del obejetivo”. Created mc_public_reader with SELECT on four public tables only, no users access or school writes. Created menteclara-neon with caching disabled.
L7. T1 verification. Verified Neon grants via pg_class, four public tables only, no DML. Vite dev initially failed on CommonJS exports. Resolved contracts from source for ESM. Local workerd via remote Hyperdrive returned 200 for empty faculties and steps, 404 for missing guide status. TypeScript and cf dry-run passed with the real binding. Independent review found no blocker. Kept general seed and private routes out. No published URL. RDD disabled/unmanaged.
