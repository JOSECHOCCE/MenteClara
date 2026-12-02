# Google — Local activation

## Objective and authorization

User requests completing Google first, then approved registration UI. Private configuration/loader, Google Cloud web client and institutional test user are ready. User specifically authorized the five reviewed pending migrations on LOCAL `localhost:5433/campusmente_db`; no production work, reset/drop/seed/DB cleanup, unrelated process termination, commits or publication authorized. Local API/web startup and narrow Google-start checks permitted. Human performs actual account login/consent; never collect password or tokens.

## Tasks

- [x] ACT-01 — Restore local PostgreSQL and read actual migration status.
- [x] ACT-02 — Deploy authorized migrations, start API/web and verify capability/proxy/cookies.
- [ ] ACT-03 — Human institutional Google browser flow; verify signup/login and report limits. IN_PROGRESS: awaiting human browser test.
      Git delivery not authorized; no commit identity.

## Observed evidence

Docker29.5.3 running; `campusmente_postgres` healthy on host5433. API private env and Prisma root env DB target tuples match localhost5433/campusmente_db; no credentials printed.
`pnpm db:migrate` executed ONCE, exit0; read-only poststatus exit0: six migrations applied, zero pending. Five authorized deployed names:

- 20261006153000_create_idempotency_records
- 20261006170000_create_identity_and_sessions
- 20261006193000_create_password_reset_tokens
- 20261007000000_create_consent_versions_and_user_consents
- 20261009180000_add_google_oidc_identities_and_transactions
  Foundations was already applied. Reviewed SQL additive, no DROP/TRUNCATE/DELETE; ON DELETE CASCADE applies to future row deletion.
  Persistent local dev services: API launcher17016/listener18428 on4000; web launcher16368/listener7776 on3000. PostgreSQL existing listeners reused, no unrelated processes terminated.
  API `/health/live` and `/health/ready`200 ok. Direct `/auth/google/capability` and Next `/api/auth/google/capability`200, available=true. Direct/proxied auth start302 to accounts.google.com `/o/oauth2/v2/auth` (redirect not followed). Temporary HttpOnly/Lax host-only cookie scoped `/api/auth/google/callback`, Max-Age299s; local Secure=false, no-store; proxy retains Set-Cookie. Two temporary OIDC-start transactions created; no callback/token exchange/signup/account login performed.
  Web `/login` and `/register`200. No new source/env/migration file changes during runtime launch.

## Routing and limits

ODD bounded command workers with synchronous operational checks, RDD off. No new code/TDD work in this phase. Source tests were recorded in google-local-configuration.md; operational checks do not establish full OAuth success or UI visual/accessibility compliance. No broad API suite with DB cleanup, seed or reset. Production HTTPS deployment not tested.

## Next step

Human opens http://localhost:3000/login, chooses Google and their institutional @unsch.edu.pe account, then reports resulting screen/error. Do not send passwords/cookies/callback URL query parameters. Verify real session/user creation without secrets as authorized; then proceed to approved Google-bottom registration design in `odd/tasks/f1-register-editorial.md`. If blocked by Google organization policy, report concrete required admin action rather than weaken domain/security rules.
