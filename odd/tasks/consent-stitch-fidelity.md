# Consent Stitch fidelity restoration

## Authorization and objective

User reviewed authenticated screenshot, requested literal clone of approved Stitch consent screen, not reinterpretation. Accepted proposal: compact approved cards with accessible “Ver términos íntegros” disclosure, canonical text intact. Reference screen6dcc3d7229a9411997d0bc5abf0972bd/project5690296688273625285. Exact downloaded HTML and screenshot available as TEMP references. Explicit approved exception: no urgency/emergency-contact banner/sidebar/link; never restore them. No demo-state selector/mock success handlers.

## Scope

Only apps/web/src/app/consent/page.tsx and consent.spec.tsx. Reproduce original HTML composition/typography/colors/spacing/sidebar/header/card scope chips/action area rather than loosely matching. Preserve actual catalogue API, code/version/date, user selections/partial success/error/loading/version handling, navigation/keyboard access. Use existing local official crest; no new assets/fonts/dependencies. Present prototype’s short UI titles/summaries, with real legal identity and entire normative text in clearly accessible disclosure, rendered semantically not raw Markdown. Preserve only the previously approved exact contact sentence omission; do not edit contracts/DB/full terms/version or invent legal claims. Do not hide consent-dependent effects or force acceptance.

## Tasks

- [x] FID01 — Restore exact reference markup/styles, compact card copy and safe readable terms disclosure; update regressions. Status: completed. Route: one delegated writer for two non-trivial files. TDD web OFF (explicit F1 frontend task convention), ordinary functional checks.
- [ ] FID02 — Independently verify fidelity anchors and behavior; surface browser-comparison limits. Status: in progress. Acceptance: screenshot/HTML compared, not just API testpass; all existing consent behavior preserved, raw Markdown absent, complete terms accessible, no urgency notices. Same-viewport browser screenshot required to claim pixel-perfect; if unavailable, do not claim measured pixel equality, user visual inspection remains pending.

## Checks and delivery

Focused API-mocked Vitest consent spec, full web suite if applicable, web typecheck, scoped ESLint/Prettier/diff. No DB/sourcebackend/auth/credential/session/service/environment changes, account creation, dependency installation, commits/push. RDD off; ASSESS after writer and follow returned verification plan. About400diff lines advisory not cap; no artificial minification/splitting. Preserve earlier dirty work.

## Evidence and references

Current page renders Markdown in p.whitespace-pre-wrap, uses legal long titles as UI headings, chip below heading, privacy link below intro, missing counter separator, excessive sidebar my-auto padding. Official TEMP screenshot: C:/Users/yaran/AppData/Local/Temp/campusmente-consent-approved-stitch-reference.png. Official TEMP HTML: C:/Users/yaran/AppData/Local/Temp/campusmente-consent-approved-stitch-reference.html. User current screenshot: C:/Users/yaran/AppData/Local/Temp/pi-clipboard-75ecd9e5-31fe-4858-a3b6-2e87face222f.png. Writer completedonlyconsentpage/spec, exactHTML+bothimagesread/structuralcomparison; sidebar topaligned/exportpalette/spacing/headerrightprivacy/chips/actions/localtermsdisclosure+restrictedReactMarkdown/noHTML. Focused16/full103tests/tsc/scopedlint/prettier/diffPASS. InitialtesttransientDOMfailurecorrected. Same-viewportresultscreenshotnotperformedbywriter; doNOTclaimpixel-perfect. Localbody:has responsiveoverride used because global1024minimum, independentreviewneededforroute-onlyscope. PrototypePhase1privacyclaimomittedbecausecanonicaltermsnotbacking; nonewpolicy. NativeASSESSunassessable/RDDoff=>independentverifierrequired. NextsameviewportbrowserfixturecomparisonifexistingEdge/Playwrightavailable withoutinstalls/usercookies/DBwrites, plusfunctional/staticchecks.
