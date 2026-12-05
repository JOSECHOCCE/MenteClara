# MC-001B — Suite Documental de Ingeniería de Software v2 (`docs/01` a `docs/06`)

- **Feature / Bloque:** Bloque 0 (`odd/tasks/v2-b0-clean-slate.md`)
- **Topic Engram:** `odd/mc-001b-engineering-docs/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama y Commit:** `feature/v2-b0-clean-slate` (`3cc07f7`)
- **Estrategia de entrega:** `ask-on-risk` | **Test runner:** N/A (documentación pasiva; revisión estructural y enlaces internos) | **Líneas autoradas:** `+1710 / -9` (8 documentos Markdown)

## Specs

- **S1 (`MC-001B`):** `"una consulta en docs esta bien docuemntado tarea por tarea para armar el sistema, ? los requisitos funcionales no funcionales , que es lo que va hacer nuestro sistema, cual es el proposito, arquitectura, base de dtaos etc, osea una documentación profesional a nivel de ingeniero"` -> `"si adelante"` — Producir los 6 documentos maestros de ingeniería en `docs/` (`01-vision-y-alcance.md` a `06-backlog-ingenieria.md`) alineados 1:1 con la arquitectura hexagonal Cloud-Agnostic, las reglas clínicas y las 27 tareas `MC-001`..`MC-DEP-002`.

## Tasks

- [x] **MC-001B**: Redactar suite documental profesional `docs/01` a `docs/06` e indexar `README.md` y `docs/plan-v2-implementacion.md`
  - **Linked:** `S1`
  - **Dependencias:** `MC-001`
  - **Route:** `inline` (`Risk: none` — artefactos pasivos de documentación sin código ejecutable)
  - **Superficies:** `README.md`, `docs/plan-v2-implementacion.md`, `docs/01-vision-y-alcance.md` (`169` líneas), `docs/02-requisitos-srs.md` (`321` líneas), `docs/03-arquitectura-software-c4-adr.md` (`311` líneas), `docs/04-modelo-datos-y-almacenamiento.md` (`404` líneas), `docs/05-especificacion-api-e-ia.md` (`225` líneas), `docs/06-backlog-ingenieria.md` (`249` líneas)
  - **TDD / Evidencia:** Excepción documentada de TDD (documentación técnica pasiva); validación estructural de enlaces cruzados, diagrama DAG, 28 RF + 18 RNF, 19 tablas físicas + `vector(768)` y trazabilidad de las 27 tareas
  - **Commits:** `3cc07f7`, `5ff08aa` (registro ODD)

## Log

- **L1 (2026-12-02):** Usuario solicitó documentación profesional completa antes de inicializar código; aprobada creación de la suite `01..06`.
- **L2 (2026-12-02):** Escritos los 6 documentos maestros (`3cc07f7`), actualizado índice y guardada observación en Engram.
- **L3 (2026-12-04):** Creado documento ODD individual por tarea (`odd/tasks/mc-001b-engineering-docs.md`) con espejo completo en Engram.
