# F1 — Consent editorial integration and contact-copy removal

## Objective and authorization

User approved Stitch consent screen `6dcc3d7229a9411997d0bc5abf0972bd` in project `5690296688273625285`, then explicitly requested removing emergency/urgency/crisis-contact UI from this and all existing screens, without replacement links. Parent retrieved exact HTML export. This is an accepted visual-scope exception to earlier F1 crisis-banner evidence, not authority to change backend safety routing, policy, consent definitions/versioning or clinical safeguards.

## Scope and constraints

Three coordinated work units, one delegated writer due multi-file implementation. Preserve prior unrelated dirty worktree changes; no commits/push, DB/env/Google/backend/contracts/shared-auth-layout modifications. Consent: approved split institutional32% min390/max480 sidebar plus main readable max820px column, ivory/teal, official local crest, three independent unchecked modules, real catalogue and accept API/version handling, accepted/loading/no-selection/error states, privacy and open-resources navigation. Omit all prototype demo controls/fake success and emergency banner/sidebar contact block. Preserve clinical limitations and data safeguards. Dynamic consent terms must not accidentally reintroduce contact banners: remove only emergency-contact presentation fragments without stripping no-diagnosis/no-therapy limitations or altering consent codes/versions/persistence. User explicitly approved presentation-only omission of the exact canonical routing sentence: “Si estás atravesando una crisis emocional aguda o pensamientos de autolesión, el copiloto te derivará de inmediato a las líneas de ayuda de emergencia (**Línea 113 opción 5** del MINSA o atención presencial en Bienestar UNSCH).” Preserve its heading “No para situaciones de emergencia”, all other terms, backend, contracts, versions and persistence. Omit only this exact sentence; no arbitrary normative rewrites.
Other screens: remove emergency/urgency/crisis-contact messages and links from student dashboard, psychologist proactive-crisis contact copy, privacy, recovery and reset footers, home emergency-routing sentence. Ordinary institutional privacy/rights support (e.g. Defensoría email) is not emergency contact and remains outside removal scope. Keep privacy-law and non-diagnostic disclaimers, account-suspension styling and generic UI crisis styles. No general redesign of other screens is authorized.

## Method and delivery

Web UI TDD OFF (F1 backend-only TDD scope and explicit frontend OFF in login/recovery task docs); ordinary Vitest verification. RDD off; native ASSESS after writer then follow verification plan. Forecast roughly700–1100 authored diff lines including consent refactor/tests and mechanical cross-screen removal. About400lines is advisory only; no truncation/artificial splitting. Delivery strategy ask-on-risk applies only if commit/PR requested; neither requested nor authorized, no Git delivery commands.

## Tasks

- [x] CONSENT01 — Integrate approved consent layout and real behavior, without contact messaging. Status: completed. Acceptance: clear independent choices, readable real terms, no fake/demo controls, accessibility and functional tests pass.
- [x] CONSENT02 — Remove emergency contact UI from all mapped existing screens and update regression coverage. Status: completed. Acceptance: all7source rendering surfaces handled including dynamic consent content, no replacement links, existing layout and business behavior preserved.
- [x] CONSENT03 — Run checks and independent verification required by native assessment. Status: completed. Acceptance: focused/full web suite, tsc, scoped lint/format/diff; report any pre-existing failures or unavailable browser visual comparison honestly.

## Authorized checks

- `pnpm --filter @campusmente/web exec vitest run src/app/consent/consent.spec.tsx src/app/dashboard/dashboards.spec.tsx src/app/forgot-password/forgot-password.spec.tsx src/app/reset-password/reset-password.spec.tsx src/app/privacidad/privacidad.spec.tsx src/app/page.spec.tsx`
- `pnpm --filter @campusmente/web exec vitest run`
- `pnpm --filter @campusmente/web exec tsc --noEmit --incremental false`
- Scoped ESLint/Prettier check/git diff --check of allowed files (exact paths supplied in writer prompt).

## Evidence and next step

Read-only scout mapped7rendering source files/5existing specs plus home spec authorized for regression coverage. Shared auth layout, login/register and UI styling are not affected; aliases redirect only. Canonical consent catalogue remains unchanged. Prototype HTML confirmed remote export; privacy/LLM/QR cards, code/version metadata, action area and institutional sidebar adopted except user-rejected contact modules. Writer stopped before changes because canonical contacts were combined with a normative routing sentence. Human selected explicit approval to omit that exact sentence in frontend presentation only; resumed bounded writer completed13authorized files, no backend/contracts/version/sharedcomponent edits. Writer gpt-6.1-sol/medium: focused45tests and fullweb101tests PASS, tsc/lint/prettier/diffPASS after corrected intermediate failures. Source search found no additional rendered contacts. Exact omission retains every other term and heading; real acceptance/version/time/partial-success retry coverage added. HEAD diff includes prior changes and is not writer-only count. Browser/keyboard/zoom comparison not performed. Native ASSESS unassessable due unrelated untracked files; RDDoff plan requires independent verifier. Independent verifier completed scoped readback of13files and allchecks: focused45/full101tests PASS; tsc/lint/prettier/diffPASS. No blockers after clarifying emergency-only scope; institutional Defensoría rights/privacy mailto remains intentionally. Exact approved frontend sentence omission preserves heading/allotherterms and canonicalbackendcontract; real code/version/time and partialsuccessretry confirmed. Browser visual/keyboard/200%zoom not exercised, user visual inspection pending. No commits or publishing. Technical integration complete.
