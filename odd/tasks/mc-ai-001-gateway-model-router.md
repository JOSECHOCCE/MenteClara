# MC-AI-001 — Conectar Cloudflare AI Gateway y `ModelRouter` (`REASONING` / `FAST` / `Fallback`)

- **Feature / Bloque:** Bloque 3 (`odd/tasks/v2-b3-compound-ai.md`)
- **Topic Engram:** `odd/mc-ai-001-gateway-model-router/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama:** `feature/v2-b3-compound-ai` | **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (focalizado exclusivamente en `MC-AI-001` según regla `3.4`)
- **Líneas autoradas reales:** `1126` líneas (`7` archivos en commit `8675a79`: puerto hexagonal `AiRouterPort`, política pura `ModelRouter`, adaptador HTTP real `CloudflareAiGatewayAdapter`, módulo `@Global()` `AiModule`, pruebas unitarias y suite HTTP real contra pasarela efímera)

## Specs

- **S1 (`RNF-PORT-01` — Puerto hexagonal `AiRouterPort`):** Definir en `apps/api/src/core/ports/ai-router.port.ts` las interfaces agnósticas `AiRouterPort` (`generateStructured`, `embedTexts`, `getMetricsSnapshot`), tipos de tier (`REASONING` | `FAST`) y telemetría (`modelUsed`, `providerUsed`, `tierUsed`, `latencyMs`, `gatewayCached`, `totalTokens`, `fallbackUsed`, `usedLocalFallback`, `attempts`) con `0` importaciones de SDKs de IA.
- **S2 (`RF-AI-01`, `ADR-003` — Política de enrutamiento `ModelRouter`):** Separar cadenas por criticidad y timeout: `REASONING` (`18_000 ms`, primario `gemini-2.5-pro` -> secundario `gemini-2.5-flash` con `thinkingBudget`), `FAST` (`4_500 ms`, primario `gemini-2.5-flash` -> secundario `llama-3.3-70b-versatile` en Groq) y `EMBEDDING` (`3_000 ms`, `text-embedding-004` `768` dims con `cf-aig-cache-ttl: 3600`).
- **S3 (`RF-AI-01 CA-01..02`, `RNF-REL-02` — Adaptador HTTP real `CloudflareAiGatewayAdapter` y `AI_FALLBACK`):** Ejecutar peticiones HTTP reales hacia `${gatewayBaseUrl}/google-ai-studio/...` y `${gatewayBaseUrl}/groq/openai/v1/chat/completions` con `AbortController` para timeouts reales, leer `cf-aig-cache-status: HIT` (`gatewayCached`), conmutar automáticamente ante `429`/`5xx`/timeout/error de esquema JSON hacia el modelo secundario y degradar de forma determinista a `AI_FALLBACK` (`usedLocalFallback: true`, `fallbackUsed: true`) cuando todos los proveedores fallen o `AI_ENABLED=false`.
- **S4 (Módulo `@Global()` y verificación HTTP real obligatoria):** Exportar `AI_ROUTER_PORT` vía `AiModule` en `AppModule` y verificar con pruebas unitarias + servidor HTTP efímero real (`CloudflareAiGatewayAdapter`): invocación diferenciada `REASONING` vs `FAST`, detección de `cf-aig-cache-status: HIT`, conmutación automática ante `429`/`503`/timeout, degradación limpia a `AI_FALLBACK` al caer ambos proveedores y generación de embeddings `768` dims + fallback en error.

## Tasks

- [x] **MC-AI-001**: Implementar `AiRouterPort`, política `ModelRouter`, adaptador HTTP `CloudflareAiGatewayAdapter`, `AiModule`, pruebas unitarias y suite de integración HTTP real focalizada en `MC-AI-001`
  - **Linked:** `S1`, `S2`, `S3`, `S4`
  - **Dependencias:** `MC-INF-001`
  - **Route:** `inline + verified` (`Risk: item 3 & 4` — nuevo puerto transversal `AiRouterPort` exportado globalmente en `AppModule` + timeouts asíncronos `AbortController` y conmutación de failover)
  - **RED -> GREEN:** Rojo observado antes de implementar (`2 failed` suites en `api`). Verde tras implementación (`task-2235` + verificador `61168cc5`): `prettier --check`, `pnpm --filter @campusmente/api run typecheck`, `eslint`, `model-router.policy.spec.ts` (`2/2`) y `ai-gateway-router.integration.spec.ts` (`5/5` contra pasarela HTTP efímera real y `AppModule`). Suite global reservada para cierre de Bloque 3 (regla `3.5`).
  - **Commit:** `8675a79`

## Log

- **L1 (2026-12-04):** `"adelante ahz la tarea 1"` — Rama `feature/v2-b3-compound-ai` creada; documento ODD y espejo completo en Engram generados antes de escribir pruebas `RED` focalizadas en `MC-AI-001`.
- **L2 (2026-12-04):** Verificador independiente (`61168cc5-4710-487e-bfaa-97281838f74a`) emitió dictamen **`PASS` en `S1–S4`** con `0` bloqueantes bajo pruebas focalizadas exclusivamente en `MC-AI-001` (`7/7` en verde). Commit `8675a79`.
