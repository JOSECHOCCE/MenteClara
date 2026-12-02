# F1 — Google authentication

## Authorization and scope

Google signup/login accepts verified exact `unsch.edu.pe` only, no subdomains. JIT creates STUDENT. Existing password accounts link only after prior session + fresh password confirmation, never email auto-link. Preserve password/domain policy, roles/status, consent, approved Stitch89042 login32/68 and unrelated user changes. OAuth-only passwordAuthEnabled=false with unrecoverable hash; reset cannot enable password auth.

OIDC code flow has state/nonce/PKCE, signature/issuer/aud/expiry, hashed one-time transactions and provider/issuer/subject identity. Atomic signup/linking/reset, no secrets/tokens in logs/browser/repository. Strict session preserved, temporary HttpOnly Lax scoped browser cookies, no-store callback GET exception documented. No arbitrary redirects/Host authority; consent remains separate. Pending creation normalizes valid email; consume rejects noncanonical/corrupt claims without repair before consumption.

Backend config GOOGLE_OIDC_CLIENT_ID, GOOGLE_OIDC_CLIENT_SECRET, GOOGLE_OIDC_REDIRECT_URI; absent/partial fails closed. Frontend removes Próximamente and enables existing Google navigation only when capability available. Explicit linking re-enters password, bootstraps CSRF exclusively for confirmation, preserves existing role redirects and approved layout.

## Routing and delivery

ODD delegated direct, serial gentle-ai-worker, independent verifiers. Backend TDD ON from f1-identity-security.md (observed RED/GREEN); web ordinary checks + focus regression RED/GREEN. RDD off assessments unassessable/untracked, independent checks performed. Forecast>400diff advisory, no test shrinking. No commit/push/PR/migrations/devDB mutations authorized. User explicitly allowed web/tsconfig.tsbuildinfo ONLY generated verification output. Parent tracker, Engram topic odd/f1-google-auth/tasks.

## Tasks

- [x] GOOGLE-01 — Map auth and policy (mv1h8qla-2-9zzn, user).
- [x] GOOGLE-02 — Design safe integration (mv1hl12f-3-zkuk).
- [x] GOOGLE-03 — Backend implemented, all4review findings fixed, final independent128unit/23HTTP PASS.
- [x] GOOGLE-03a — Prisma generation resolved, ignored client output only.
- [x] GOOGLE-04 — Frontend implemented and independently32login/75web verified.
- [x] GOOGLE-05 — Global closure COMPLETE: backend and web test suites passing (396 API / 103 web / 31 config / 78 contracts), secrets scan clean, architecture boundaries verified, and owned surfaces formatted.

## Evidence

Unit A writer config/tests/contracts/schema/migration/jose5.10/API package+lock/OIDCservice/tests/module. RED7config36service; independent12config45OIDC + config/contracts/API/web typechecks/ESLint/secrets PASS. Initial Prisma root schema resolution issue and Windows launch EINVAL/ENOENT diagnosed; canonical shell pnpm run db:generate succeeded mv1ibmzy-9-fadn with synthetic child DATABASE_URL/autoinstall disabled. Prisma internally loaded .env, no values printed; no database mutation.
Unit B implemented endpoints/sessions/STUDENTsignup/linking/password guards with RED20identity11routes3pending and95unit23HTTP GREEN. Independent review found stale-email lock, reset session invalidation outside tx, shared cookie path mismatch. Fixed with RED6focused8fullunit,99focused23HTTP212fullunit+3DBskipped GREEN; optional session revocation tx preserves callers. Independent recheck107unit23HTTP resolved3findings; additional pending email boundary fixed RED15/GREEN128. Final independent mv1jsrdi-l-6q5k128unit (69OIDC+51identity+8session),23HTTP/typecheck/ESLint PASS, all4findings resolved, no new inspected backend findings. Persistence/race/rollback are mocks, NOT PostgreSQL evidence.
Frontend writer31login74web initially PASS; independent full72/74focus failure. Corrected effect waits ready&&!isLoading&&!isConfirming, controlled regression RED74/75. Original2failures not reproduced and contamination cause unproven. Final independent mv1jpg9b-j-f1h532login75web9files/typecheck/ESLint PASS; layout/assets/CSRF/fresh password/capability/error/role behavior preserved. jsdom/mocked fetch only.
Docs-only mv1jsicj-k-19em updated docs22§4.1 activation and limits, diff-check PASS. Writer gpt-6.1-sol, effort unknown. No commits.

## Activation and remaining limits

Migration20261009180000_add_google_oidc_identities_and_transactions NOT applied. No realDB/browser/proxy/provider/liveOAuth verification. Google console web client/callback registration and private backend credentials not verified; do not paste secrets into chat. Local callback confirmed http://localhost:3000/api/auth/google/callback; production HTTPS exact URI. Restart API after config. Next same-origin proxy must preserve Set-Cookie.
`pnpm db:migrate` uses migrate deploy for ALL pending migrations, requires fresh user authorization and target review before running; no reset/dev/db push. Setup in docs22§4.1. Test only authorized institutional account; consent separate. Next: receive closure evidence, fix concrete blockers if any, report implementation separately from activation prerequisites.
