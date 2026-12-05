# MC-AI-003 — Motor Psicométrico Determinista de 5 Dimensiones y `CrisisFirewall`

- **Feature / Bloque:** Bloque 3 (`odd/tasks/v2-b3-compound-ai.md`)
- **Topic Engram:** `odd/mc-ai-003-psychometric-crisis/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama:** `feature/v2-b3-compound-ai` | **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (focalizado exclusivamente en `MC-AI-003` según regla `3.4`)
- **Líneas autoradas reales:** `870` (`5` archivos en commit `3ff5c07`: dominio puro `psychometric-engine.ts`, `crisis-firewall.ts`, `psychometric-validation.error.ts` y batería exhaustiva de casos borde)

## Specs

- **S1 (`RF-EVA-02` — `PsychometricEngine` de 5 dimensiones):** Implementar en `apps/api/src/modules/screening/domain/psychometric-engine.ts` una función pura (`0%` dependencias externas) con las fórmulas y cortes exactos de `docs/05-especificacion-api-e-ia.md` §3: `GAD7` (`7` ítems `0..3`, `0..21`: `0–4` `MINIMAL` · `5–9` `MILD` · `10–14` `MODERATE` · `15–21` `SEVERE`), `PHQ9` (`9` ítems `0..3`, `0..27`: `0–4` · `5–9` · `10–14` · `15–19` `MODERATELY_SEVERE` · `20–27` `SEVERE`), `BURNOUT_UNSCH` (`5` ítems `0..4`, `0..20`: `0–5` · `6–10` · `11–15` · `16–20`), `SLEEP_BRIEF` (`4` ítems `0..4`, `0..16`: `0–3` · `4–7` · `8–11` · `12–16`) y `SAFETY_CHECK` (`PHQ9_Q9` `0..3` + confirmación directa `0..1`, `0..4`: `0` `MINIMAL` · `>= 1` `CRITICAL`), con `normalizedPct = round(raw/max × 100, 2)`.
- **S2 (`RF-EVA-02 CA-02` — `overallRiskLevel` determinista):** (1) crisis ⇒ `CRISIS` + `status = "CRISIS_LOCKED"`; (2) `ANXIETY` o `MOOD` `SEVERE`, o `>= 3` dimensiones `MODERATE/SEVERE` ⇒ `HIGH`; (3) alguna `MODERATE` (o `ACADEMIC_BURNOUT`/`SLEEP` `SEVERE`) ⇒ `MODERATE`; (4) alguna `MILD` ⇒ `MILD`; (5) todas `MINIMAL` ⇒ `MINIMAL`. Mismo vector de entrada ⇒ mismo resultado bit a bit (`CA-01`).
- **S3 (`RF-CRI-01` / `RF-CRI-02` — `CrisisFirewall`):** Evaluar síncronamente `PHQ9_Q9 >= 1`, confirmación directa `SAFETY_CHECK` y diccionario léxico normalizado (minúsculas, sin tildes, signos ni letras repetidas) de expresiones explícitas de autolesión/suicidio, sin depender de ningún LLM (`RN-04`), retornando `triggerSource` y el protocolo oficial: Línea `113` opción `5` MINSA, SAMU `106` y Servicio de Psicología de Bienestar UNSCH, más pasos breves de seguridad y respiración de anclaje.
- **S4 (Verificación real obligatoria):** Batería exhaustiva de casos borde (`0` puntos, umbrales exactos `4/5`, `9/10`, `14/15`, puntaje mínimo con `PHQ9_Q9 = 1`, variantes léxicas con/sin tildes) verificando `100%` de determinismo en `< 5 ms`.

## Tasks

- [x] **MC-AI-003**: Implementar `PsychometricEngine` + `CrisisFirewall` como dominio puro con pruebas unitarias exhaustivas focalizadas en `MC-AI-003`
  - **Linked:** `S1`, `S2`, `S3`, `S4`
  - **Dependencias:** `MC-004`
  - **Route:** `inline + verified` (`Risk: item 6` — decisión clínica de seguridad cuyo error sería difícil de detectar en producción; exige verificador independiente)
  - **Superficies de edición:** `apps/api/src/modules/screening/domain/psychometric-engine.ts`, `apps/api/src/modules/screening/domain/crisis-firewall.ts`, `apps/api/src/modules/screening/domain/psychometric-validation.error.ts` y sus `*.spec.ts`
  - **Evidencia `RED -> GREEN`:** `RED` observado (`2 failed (2)`, módulos inexistentes); `GREEN` focalizado (`prettier --check`, `api typecheck`, `eslint` sobre `apps/api/src/modules/screening/domain`, `vitest run src/modules/screening/domain` → `91/91`). Verificador independiente (`4622c25f`): `PASS` en `S1–S4`, `0` bloqueadores. Tras endurecer el léxico con sus observaciones: `107/107` en `1.06s` (`crisis-firewall` `51`, `psychometric-engine` `56`).
  - **Commit:** `3ff5c07`

## Log

- **L1 (2026-12-04):** `"si"` (confirmando `MC-AI-003`) — Documento ODD creado antes del ciclo TDD (`RED -> GREEN -> REFACTOR`) focalizado exclusivamente en `MC-AI-003`.
- **L2 (Decisión técnica - 2026-12-04):** `docs/05` §3 anota `15–19: MODERATELY_SEVERE (SEVERE)`; por ello `MODERATELY_SEVERE` cuenta como `SEVERE` en la regla (2) de `HIGH` y como `MODERATE/SEVERE` en el conteo de `>= 3` dimensiones. `ACUTE_RISK` no participa en las reglas (2)–(5) porque cualquier valor `>= 1` ya fuerza `CRISIS`.
- **L3 (Cierre `MC-AI-003` - 2026-12-04):** Verificador independiente `PASS` (`S1–S4`). Sus falsos negativos léxicos no bloqueantes se incorporaron con pruebas (`quiero estar muerta`, `ojalá estuviera muerto`, `dejar de existir`, `acabar con todo`, `me corto`, `me hago daño`, `me lastimo`, `colgarme`, `pastillas`/`sobredosis`, `tirarme a las vías`, `me mataré`) y falsos positivos acotados (`me corto el pelo`, `acabar con todo el temario`). El sobre-disparo (`no quiero morir`, `el suicidio de Romeo`) es intencional por seguridad. **Pendiente para `MC-UI-003`:** `UNSCH_BIENESTAR.phone` es `null` porque no hay un teléfono oficial verificado; no se inventó ninguno y debe confirmarse con OGBU-UNSCH. Recomendable revisión clínica del léxico.
