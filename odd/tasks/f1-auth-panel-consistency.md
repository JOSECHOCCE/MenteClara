# F1 — Shared authentication panel geometry

## Authorization and scope

User approved login baseline:32% desktop panel, min390px/max480px, identical internal margins. Unified login/register/forgot-password via private shared auth-layout components, reusable for future approved access screens. No auth/business/Google/backend/env/assets/DB/other-page changes or Git delivery authorized. Google diagnosis remains paused.

## Tasks

- [x] PANEL-01 — Confirm mismatch and approve login baseline.
- [x] PANEL-02 — Implement reusable layout and adopt across three pages with focused tests.
- [x] PANEL-03 — Independently verify unit checks and actual desktop geometry.
      No commits/push/PR; commit identity none.

## Implemented

New `apps/web/src/app/_components/auth-layout.tsx` exports AuthFrame/AuthPanel/AuthHero. Desktop32%/min390/max480/shrink0/px10py8 shared; hero fills remaining width. Page-specific370px caps removed for equal inner width/inset. All3pages adopted shared primitives, preserving forms/API/Google wiring/content/photos/phrases and recovery centering/footer. Responsive below-lg hero now hidden consistently, including login. Shared component has2focused tests; page adoption assertions retain32login+11register+7recovery tests.

## Observed checks

Writer52/52 across4specs, no-incremental webtypecheck, scoped ESLint/Prettier/diff PASS. Initial4file format failures corrected on authorized surfaces; login formatting enlarged historical diff, task incremental count not claimed. Web TDD OFF, normal functional checks. RDD off; ASSESS unassessable ambient untracked => independent verifier.
Independent52/52 PASS. Headless Chromium measured ALL3routes matching exactly:
-1024x900: panel390px, form309px.
-1440x900: panel460.797px, form379.797px.
-1920x900: panel480px, form399px.
Padding40px left/right on all3; border accounts for1px content difference. Hero occupies remaining width, no gap/horizontaloverflow. At1440x600 login/register scroll with controls reachable; recovery form/footer fit and reachable. No submits/provider diagnostics/DB/user login/browser installs.

## Next step and limits

User refreshes login/register/forgot-password to review. Future approved authentication screens must reuse shared components, not independent panel widths. Google callback remains unresolved/paused. No production/real auth or recovery-email delivery verification claimed by geometry tests.
