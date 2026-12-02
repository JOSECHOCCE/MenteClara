# F1 — Establish new password

## Objective and authorization

Integrate user-approved Stitch screen `49443f201c5a4f3399028719d52340c1` in project `5690296688273625285` (Establecer nueva contraseña). User explicitly selected this version and its centered geometry. No additional visual approval required before implementation.

## Scope and constraints

Only reset-password page and focused tests. Reuse shared AuthFrame/AuthPanel/AuthHero, official local crest and existing campus photography. Same 32% desktop panel, min390/max480, px40/py32, centered left content as other auth screens. Preserve real reset API/token handling, existing password policy, missing/expired/invalid token states, loading/error/success, confidentiality and crisis support. No prototype state-selector/demo handlers or mock success. No backend, Google, environment, DB, unrelated dirty files or shared-layout redesign. Existing feature branch `feature/f1-identity-security`; no commit/push requested, so none authorized under delivery safety policy.

## Checks and routing

Route: delegated bounded writer (page+tests, multi-file write trigger), then native read-only ASSESS and required verifier. RDD off. Web UI TDD OFF: F1 backend-only TDD scope and explicit web OFF in f1-forgot-password-editorial.md / f1-auth-panel-consistency.md. Runner Vitest/jsdom.

Authorized checks:

- `pnpm --filter @campusmente/web exec vitest run src/app/reset-password/reset-password.spec.tsx`
- `pnpm --filter @campusmente/web exec tsc --noEmit --incremental false`
- `pnpm exec eslint apps/web/src/app/reset-password/page.tsx apps/web/src/app/reset-password/reset-password.spec.tsx`
- `pnpm exec prettier --check apps/web/src/app/reset-password/page.tsx apps/web/src/app/reset-password/reset-password.spec.tsx`
- `git diff --check -- apps/web/src/app/reset-password/page.tsx apps/web/src/app/reset-password/reset-password.spec.tsx` Forecast: one coherent screen integration roughly 300–450 authored diff lines, no PR creation/publishing.

## Tasks

- [x] RESET01 — Integrate approved centered screen and preserve behavioral tests. Status: completed. Acceptance: approved visual hierarchy/local assets/shared geometry in every state, real API preserved; focused tests, typecheck, lint, format pass.
- [x] RESET02 — Independently verify required behavior and close. Status: completed. Acceptance: observed verification evidence and scoped readback, no unrelated edits; report unavailable checks honestly.

## Evidence and next step

Existing worktree has extensive unrelated prior changes; preserve all of them. Prototype HTML retrieved successfully; actual production must omit demo state buttons and use real navigation. Writer completed page/spec only; 15 focused tests, web typecheck, scoped lint, format and diff check PASS. Writer gpt-6.1-sol/medium. Actual diff 551 additions/348 deletions, above advisory heuristic for coherent layout/state/test migration, no artificial splitting or publishing. Browser visual comparison not performed. Native ASSESS unavailable due unrelated untracked files; RDD off, plan requires independent verifier treating risk as high. Independent read-only verifier confirmed all five authorized checks PASS (15 tests), real API/policy and all states/navigation/local assets/shared geometry/footer/accessibility. No material issue found. Browser visual comparison unavailable: implementation technically verified, pending user visual inspection in browser. No commits or push. Commit evidence: not authorized; none created.
