# MC-001 — Archivar v1 en `archive/v1-legacy` y Limpiar Workspace v2

- **Feature / Bloque:** Bloque 0 (`odd/tasks/v2-b0-clean-slate.md`)
- **Topic Engram:** `odd/mc-001-archive-v1-clean-slate/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama y Commit:** `feature/v2-b0-clean-slate` (`46d1679`) + respaldo remoto `origin/archive/v1-legacy` (`1c19dfe`)
- **Estrategia de entrega:** `ask-on-risk` | **Test runner:** N/A (operación Git y limpieza de árbol de trabajo; sin código fuente ejecutable) | **Cambios:** `755` archivos (`+128 / -173480` líneas heredadas de v1 archivadas)

## Specs

- **S1 (`MC-001`):** `"borra todo vamos a construir desde cero"` — Conservar intacto el historial y código v1 en `origin/archive/v1-legacy` (`1c19dfe`), limpiar el árbol de trabajo preservando `.git`, `.engram`, `.agents`, `.gitignore`, `.gitattributes`, `.env` locales, `README.md` y `docs/plan-v2-implementacion.md` (eliminando posteriormente `.agents/rules` obsoleto en `1c2ed08`).

## Tasks

- [x] **MC-001**: Archivar código legacy `v1` en rama remota y reiniciar árbol limpio para `v2`
  - **Linked:** `S1`
  - **Dependencias:** Ninguna
  - **Route:** `inline` (`Risk: item 1` — limpieza masiva mitigada por respaldo intacto previo en `origin/archive/v1-legacy` `1c19dfe`)
  - **Superficies:** Raíz del repositorio (`README.md`, `docs/plan-v2-implementacion.md`, `odd/tasks/v2-b0-clean-slate.md`), preservando `.git/`, `.engram/`, `.gitignore`, `.gitattributes`, `.env`
  - **TDD / Evidencia:** Excepción documentada de TDD (limpieza de repositorio sin módulo ejecutable aún); comprobado estado previo en `origin/archive/v1-legacy` (`1c19dfe`) y limpieza verificada por `git status`
  - **Commits:** `46d1679` (reset limpio), `215a982` (registro ODD), `1c2ed08` (limpieza de `.agents/rules` heredado)

## Log

- **L1 (2026-12-02):** Solicitud original del usuario `"borra todo vamos a construir desde cero"`. Se creó la rama remota `origin/archive/v1-legacy` sobre `1c19dfe` antes de limpiar el workspace.
- **L2 (2026-12-02):** Ejecutado commit `46d1679` en `feature/v2-b0-clean-slate` y registrado en `215a982` + memoria Engram `features/v2-mc-001-clean-slate`.
- **L3 (2026-12-02):** En `1c2ed08` se eliminaron las reglas obsoletas de v1 en `.agents/rules/` tras confirmación `"y MC-00?, elimina agents rules, pushea al repositorio, se esta trabajando con ele cosistema de gentle ai?"`.
- **L4 (2026-12-04):** Creado documento ODD individual por tarea (`odd/tasks/mc-001-archive-v1-clean-slate.md`) con espejo completo en Engram.
