# MC-INF-002 — `QueuePort` y Topología `BullMQ` con *Workers*, *Backoff* y `DLQ`

- **Feature / Bloque:** Bloque 1 (`odd/tasks/v2-b1-infrastructure.md`)
- **Topic Engram:** `odd/mc-inf-002-bullmq-queues/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama y Commit:** `feature/v2-b1-infrastructure` (`04adc5e`)
- **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (`pnpm --filter @campusmente/api run test:integration` + `pnpm test`) | **Líneas autoradas:** `+564 / -1` excl. `pnpm-lock.yaml` (`131` líneas)

## Specs

- **S1 (`MC-INF-002`):** `"adelante me avisas si ya no necesitas docker"` — Implementar puerto hexagonal puro `QueuePort` (`enqueue`, `registerWorker`, `getQueuesHealth`, `getDlqJobs`), `QUEUE_NAMES` (`assessment.analyze`, `rag.index`, `ops.backup`) y políticas `DEFAULT_QUEUE_POLICIES` (`3`/`2000ms`, `3`/`3000ms`, `2`/`10000ms`) más adaptador `BullMqQueueAdapter` soportando `PROCESS_ROLE=all|api|worker`, *exponential backoff*, saneado `:` -> `-` en `jobId` y transferencia idempotente a `*.dlq`, validado contra Redis 7 real.

## Tasks

- [x] **MC-INF-002**: Implementar `QueuePort`, `BullMqQueueAdapter`, `QueueModule` y pruebas reales en Redis 7
  - **Linked:** `S1`
  - **Dependencias:** `MC-INF-001`
  - **Route:** `inline + verified` (`Risk: item 4 & 5` — concurrencia/reintentos/DLQ BullMQ y nueva dependencia `bullmq` `^6.7.12` con `msgpackr-extract: false`)
  - **Superficies:** `apps/api/package.json`, `pnpm-workspace.yaml`, `apps/api/src/core/ports/queue.port.ts`, `apps/api/src/infrastructure/queue/bullmq-queue.adapter.ts`, `apps/api/src/infrastructure/queue/queue.module.ts`, `apps/api/src/app.module.ts`, `apps/api/test/integration/bullmq-queue.integration.spec.ts`
  - **TDD / Evidencia:** Aplicado ciclo `RED -> GREEN`: escrita primero `apps/api/test/integration/bullmq-queue.integration.spec.ts` y observada fase `RED` (`Cannot find module '../../src/core/ports/queue.port'`); implementados puerto puro, adaptador con `sanitizeJobId` (`:` -> `-`), `dlq-${sanitizedId}` y soporte `rediss://` TLS; verificados `test:integration` (`11/11`, `5/5` BullMQ en Redis 7 real), `pnpm test` (`6/6`), `typecheck`, `lint`, `format:check`, `build` y verificador independiente (`PASS`)
  - **Commits:** `04adc5e`, `68828ef` (registro ODD)

## Log

- **L1 (2026-12-04):** Iniciado `MC-INF-002` bajo TDD estricto sobre `feature/v2-b1-infrastructure`; observada fase `RED` antes de implementar `queue.port.ts`.
- **L2 (2026-12-04):** Descubierto que BullMQ v6 rechaza `:` en `jobId` custom y omite `'paused'` en `JobType`; saneado `jobId` (`:` -> `-`) y configurado `msgpackr-extract: false` en `pnpm-workspace.yaml`.
- **L3 (2026-12-04):** Autorizado por usuario (`"adelante me avisas si ya no necesitas docker"`); commit `04adc5e` tras `PASS` de verificador independiente y re-verificación completa (`11/11` integración, `6/6` unit/API).
- **L4 (2026-12-04):** Creado documento ODD individual por tarea (`odd/tasks/mc-inf-002-bullmq-queues.md`) con espejo completo en Engram.
