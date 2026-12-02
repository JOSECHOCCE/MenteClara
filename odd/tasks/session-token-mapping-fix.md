# Session token column mapping fix

## Authorization and diagnosis

User explicitly authorized the minimal login fix. Runtime Prisma DMMF expects Session.tokenHash as physical tokenHash; PostgreSQL sessions contains token_hash. Source prisma/schema.prisma lacks @map("token_hash"). Index @unique(map:...) is not a column mapping. This deterministically breaks session insertion. Prisma runtime ID default is present; do not change UUIDs or database schema.

## Scope

Add only Session.tokenHash @map("token_hash") in prisma/schema.prisma and one focused regression spec apps/api/src/infrastructure/prisma/prisma-schema-mapping.spec.ts. Regenerate existing Prisma Client through installed API runner with explicit schema path. Restart only positively identified project API process tree, preserve frontend and unrelated dirty changes. No DB migration, seed, account/password changes, real credential use/login, PostgreSQL restart, dependency install, commits or publishing. Root/API Prisma paths may be aliases: verify metadata before deciding paths; do not create duplicate schemas.

## Tasks

- [x] MAP01 — Add regression and physical column map; regenerate client and run focused checks. Status: completed. Route: delegated writer due schema+test non-trivial files. Acceptance: DMMF tokenHash dbName token_hash, Prisma validation/generation and existing session tests pass. TDD: follow configured backend mode if applicable; regression should observe pre-fix failure; runner API Vitest.
- [x] MAP02 — Independently verify mapping and restart scoped API. Status: completed. Acceptance: current generated client matches actual column, API/proxy ready200, frontend preserved; user must retry real login, no credentials requested or synthetic account/session creation.

## Checks

- pnpm --filter @campusmente/api exec vitest run src/infrastructure/prisma/prisma-schema-mapping.spec.ts src/identity/session.service.spec.ts
- pnpm --filter @campusmente/api exec prisma validate --schema ../../prisma/schema.prisma
- pnpm --filter @campusmente/api exec prisma generate --schema ../../prisma/schema.prisma
- pnpm --filter @campusmente/api exec tsc --noEmit --incremental false
- Scoped ESLint/Prettier/diff check on regression spec/schema as supported by existing tooling.

## Evidence and next step

Pre-fix DMMF actual missing tokenHash/extra token_hash; canonical migration already correct. Existing tests mock session model and miss physical mapping. Writer applied onlyone@mapline and20linerealDMMFspec (21additions/1deletion); REDobserved1regressionfailure/8existingpasses beforefix. Validate/tsc/lint/prettier/diffPASS, GREENNOTreached: generateattempt auto-installsprisma6.19.3via pnpmadd andfailsERR_PNPM_ADDING_TO_ROOT. No authorizeddependencyinstall; clientstale/regressionstillfails. MAP01partial. Incidentreadonlydiagnosis confirmedrootpackagesabsent/APIpackages6.19.3installed; apps/api/prisma symlinkrootprisma. Rootschemaanchoringtriggeredauto-install; noPrismapackage/lockchanges. ParentauthorizedsingleAPI-relative prisma generate --schema prisma/schema.prisma with childenvPRISMA_GENERATE_SKIP_AUTOINSTALL=1 andinstalledpackagesONLY, thenoriginalGREENchecksifsuccessful. API-relativegeneratewithskipautoinstallreachedinstalledgeneratorbutexit1EPERMrenamequery_engine-windows.dll.node; noauto-install. Parentfreshreadonlymoduleinspection confirms liveAPI20376(parent10440) positivelymatchesworkspace/main and loadedPrismaengine. UserauthorizedAPIrestart scopeallowsguardedwatcher/childstopthenONEskipautoinstallgenerate/focusedindependentchecks, noACL/force/unrelatedkills. Delegatedruntimeverificationinprogress; GREENpending, doNOTmarkMAP01doneyet. Independentverifier confirmedliveAPIenginelock, stoppedonlywatcher10440withoutForce/childexited/frontend7776preserved. API-relativegeneratePrisma6.19.3PASS withchildskipautoinstall. GREEN9/9tests, validate/tsc/lint/prettier/diffPASS. Sourcefixsinglemap+regressionspec. MAP01complete; APIcurrentlystopped4000emptyuntilscopedstart. NativeASSESSunassessabledueunrelateduntrackedfiles/RDDoff, independentverificationrequiredandperformed; noextraDB/accountoperations. SingleAPIstartPASS newlistener16692/watchertreeconfirmed, live200/ready200okdatabaseconnected/migrationsapplied, frontendlogin200/frontPID7776preserved. NoDB/account/password/auth/sessioncreation/seed/migration/dependencyinstall/commit performed. Real-userloginnotexercised: usermustretry. Technicalmappingfixandruntimecomplete; misleadingloginheading/unrelatedschemadriftremainoutscope. Allpre-existingchangespreserved. RDD off; native ASSESS after writer governs independent verification. Prisma generated artifacts command-owned, not manual edits. Known unrelated deletion_requests drift and misleading login error heading remain outside this task.
