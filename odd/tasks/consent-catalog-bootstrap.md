# Consent catalogue bootstrap

## Authorization and scope

User explicitly authorized loading only three official current consent versions into separate current database campusmente_db localhost5432, after connection/migrations verified. No users, accounts, trial data, evaluations, user-consent acceptances, full seed, migration, schema fix, credentials/config change, service restart, commit/push.

## Method and constraints

Read existing canonical source exports and ConsentVersion model/service rules before write. Import real canonical source (no manually rewritten terms). Preserve complete normative text/version/code/title/metadata; frontend exact sentence omission remains presentation-only. Insert only canonical consent-version rows with correct existing publication/effective-date semantics; no existing version overwrite. If any existing row conflicts, stop rather than silently update approved policy. Secret target URL may be read only inside parent permitted private execution, validated fixed hostname/port/db, never printed or in argv/log. Separate MENTECLARA data untouched. Ordinary structural/database verification; no code TDD applicable to data-only bootstrap. RDD off. Parent private runtime operations due agent .env access restrictions; read-only scout and independent verifier where available.

## Tasks

- [x] CAT01 — Map/import and load exact three official version rows only. Status: completed. Acceptance: exact three codes/versions/full canonical content and published/current semantics, no other model writes.
- [x] CAT02 — Verify catalogue and unchanged user/data counters. Status: completed. Acceptance: three current versions, exact source equality, existing user/account/user-consent/evaluation counts unchanged; API ready200, browser authenticated view not inferred from unauthenticatedHTTP200.

## Evidence and next step

Prior post-migration query consent_versions=0; Prisma six migrations up-to-date, API4000 ready200connected and frontend3000live. Executed one temporary source-import bootstrap through parent private in-memory URL fixedtarget. Serializable transaction created3/preserved0; fullcanonicaltext/metadataequalityPASS; publishedcurrent3(code/versionGENERAL_PRIVACY1.0,LLM_LIMITS1.0,QR_SHARING1.0). Before/after13otherpublictablecountersunchanged, no user/account/acceptance/audit/evaluation writes. Runtimeexit0andpostcommitcatalogueequalityPASS. No appsourcerepoedits orfullseed. Independentreadonlyscript/canonical/service/modelreadbackPASS no scopeviolation. IndependentHTTP APIready200/databaseconnected/migrationsapplied, proxyready200same, webconsent200routeonly, unauthcatalogue401expected. Actual3rows/equality/13othercounters are parent-observedDBproof, not independentprivateDBquery. Bootstrapimmutabilityguard+uniquenessverified, no claimuniversalDBimmutabletrigger. Noauthenticatedbrowserviewtested: usermustlogin/registerownaccountandreloadconsent; nonecreatedbybootstrap. Technicaldata-onlybootstrapcomplete.
