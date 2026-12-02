# Google — Private local backend configuration

## Authorization and scope

User authorized local OAuth JSON read from `C:/Users/yaran/Documents/Google Auth`, updating only three Google fields in private `apps/api/.env`, and adjusting backend startup loading. No migrations, DB writes, account login, service restart, commits, push or PR. Preserve unrelated work and all other env entries. Never print credentials, private JSON/env contents or connection strings.

## Implemented boundaries

- `apps/api/src/startup-env.ts`: API-local `../.env` anchored to module location using `__filename`/file URL, correct for current CommonJS src/dist runtime; dotenv uses `override: false`. Inherited production skips local loading.
- `apps/api/src/main.ts`: loading before validation, then dynamic AppModule import. Existing bootstrap behavior retained.
- `apps/api/src/startup-env.spec.ts`: 8 synthetic isolated tests covering path, inheritance, missing file, production and no process-env mutation; no real private file reads.
- `apps/api/.env`: only GOOGLE_OIDC_CLIENT_ID, GOOGLE_OIDC_CLIENT_SECRET and GOOGLE_OIDC_REDIRECT_URI configured privately. Exact callback `http://localhost:3000/api/auth/google/callback`.
- No package scripts/schema/migration/global `.env` changes. Credentials never printed or persisted in public source/memory.

## Tasks

- [x] ENV-01 — Map startup, ignore boundaries and checks.
- [x] ENV-02 — Implement startup loading and privately configure Google fields with focused tests.
- [x] ENV-03 — Assess and verify without secrets or DB access; record operational limits.
      Git delivery for all tasks remains pending explicit user authorization; no commit identity exists.

## Routing and observed checks

ODD scout `mv5qxomu-4-n7e5`. Writer `mv5r3vwd-5-yarr` failed without completion report, but left source/config changes. Recovery diagnosis was read-only; no prior execution evidence was available. Independent verifier confirmed current changes and private-config booleans. Formatting-only writer corrected the sole Prettier failure; final independent spot-check passed.
Strict backend TDD was requested from existing F1 configuration; historical RED evidence is unavailable after the failed writer. Do not claim an observed RED/GREEN history. Current GREEN is independently verified.

- Loader Vitest: 8/8 PASS, including final independent rerun.
- Config env Vitest: 12/12 PASS.
- API typecheck: PASS.
- Scoped ESLint: PASS.
- Scoped Prettier: initial failure in spec, corrected formatting-only; final PASS (3 files).
- Scoped `git diff --check`: PASS.
- Private checks: env present=true, ignored=true, tracked=false; Google ID/secret nonempty=true; exact callback=true; fields match authorized JSON=true. No values disclosed.
- Native ASSESS: unassessable due unrelated/untracked scope; treated as high, independent verification completed. RDD off; no native review lifecycle run.
  Forecast100–250diff lines was advisory only; no Git delivery authorized.

## Limits and next step

Configuration is verified, not operational OAuth completion. No real startup, DB connectivity, migration, proxy/browser/provider login, production deployment or account writes tested. Resolve target database and obtain fresh migration authorization before any deploy; `pnpm db:migrate` applies ALL pending migrations. Then authorized service startup and institutional account browser testing. Registration visual integration remains pending in `odd/tasks/f1-register-editorial.md`.
