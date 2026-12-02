# Google — Institutional callback diagnosis

## Scope

User requests completing Google before registration UI. Institutional account returns generic google=error after provider flow; personal email rejection is expected by exact unsch.edu.pe policy. Diagnose/fix concrete failure without weakening JWT/domain/linking/session security. No secret/PII/token/provider body logging, no migrations/reset/seed/cleanup/commits.

## Tasks

- [x] ERR-01 — Read-only isolate failed callback boundary.
- [ ] ERR-02 — Add bounded internal static-stage diagnostics with regression tests and verify. IN_PROGRESS.
- [ ] ERR-03 — Repeat one institutional browser attempt, locate concrete cause, apply bounded fix if required and verify live result.

## Evidence

API/web health and capability200; schema six migrations applied. Two consumed OIDC transactions and zero pending links: callback reaches backend and consumes state, but token/JWT/claims/identity outcome unlocalized. Generic catches hide cause. Google discovery/JWKS200. Fresh noncached Google endpoint Date comparisons show clock within0.4seconds, disproving prior cached-header skew suspicion. No clock changes warranted.

## Routing/checks

ODD bounded writer for service diagnostics/tests (multi-file trigger), then ASSESS and risk-gated independent verification. Backend strict TDD ON from F1 tracker; focused synthetic RED/GREEN required. Preserve browser generic errors and all security checks. Only static whitelisted internal stage/reason codes logged; never raw error/message/stack/cause, claims, account email, codes, cookies, auth URL/query or arbitrary provider fields. Diagnose OIDC and identity resolution boundary; avoid unrelated refactors/preexisting global format failures. Scoped unit tests/API typecheck/ESLint/diff; test harness must not access/reset DB.

## Next step

Implement safe diagnostics, capture only static diagnostic codes from owned API process, then human repeats institutional Google flow once. Registration UI remains pending until Google phase resolved. No claim real login works yet; no commit authorized.
