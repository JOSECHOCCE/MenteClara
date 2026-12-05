---
trigger: always_on
description: Flujo obligatorio Gentle AI + ODD tarea por tarea + TDD estricto + Engram + verificacion real en CampusMente v2.
---

# Regla de Workspace: Ecosistema Gentle AI, ODD Tarea por Tarea y TDD Estricto

Esta regla aplica a toda sesión y subagente dentro de `CampusMentev2` y complementa (sin contradecir) las instrucciones globales de Gentle AI en `GEMINI.md` y `.atl/skill-registry.md`.

## 1. Continuidad Obligatoria con Gentle AI y Engram

1. **Inicio y tras compactación:** Resolver siempre el proyecto (`mem_current_project` → `campusmentev2`, `.engram/config.json`), recuperar historial (`mem_context`, `mem_search` y `mem_get_observation`) y leer los documentos activos en `odd/tasks/` antes de modificar código.
2. **Persistencia continua:** Guardar decisiones arquitectónicas, _bugfixes_, hallazgos de infraestructura o convenciones mediante `mem_save`, y cerrar cada hito/sesión con `mem_session_summary`.
3. **Skills del registro:** Consultar `.atl/skill-registry.md` (incluyendo `work-unit-commits`, `chained-pr`, `judgment-day`) y pasar rutas exactas `SKILL.md` al delegar subagentes.

## 2. Ejecución y Documentación ODD Tarea por Tarea

1. **Una tarea del backlog a la vez:** Trabajar estrictamente tarea por tarea según `docs/06-backlog-ingenieria.md` (`MC-001` a `MC-DEP-002`). Al cerrar una tarea verificada y registrada, pedir confirmación antes de iniciar la siguiente (salvo autorización continua explícita).
2. **Documento ODD por cada tarea:** Cada tarea autorizada debe quedar documentada en `odd/tasks/<id-y-slug>.md` (además de mantener actualizado el índice del bloque `odd/tasks/v2-b*-*.md` cuando aplique), usando la estructura estándar ODD:
   - **Cabecera:** objetivo, rama, estrategia de entrega (`ask-on-risk` / `chained-pr` sobre ~400 líneas autoradas), _test runner_ y conteo real de líneas autoradas.
   - **`## Specs`:** requisitos `S#` exactos, criterios de aceptación y verificaciones aplicables.
   - **`## Tasks`:** ID de tarea, dependencias, ruta (`inline` / `delegated`), _Risk tier_, superficies de edición, evidencia `RED -> GREEN`, comandos ejecutados y hash de commit.
   - **`## Log`:** mensajes/autorizaciones del usuario con fecha y decisiones técnicas clave.
3. **Espejo completo en Engram:** Sincronizar **el contenido completo** del documento ODD (nunca solo un resumen) en Engram bajo el topic `odd/<nombre>/tasks` con `capture_prompt: false`, verificando su guardado.

## 3. TDD Estricto (`RED -> GREEN -> REFACTOR`) y Verificación Real

1. **Ciclo TDD al tocar código:** Escribir primero las pruebas unitarias o de integración, ejecutarlas y **observar el fallo (`RED`)** antes de escribir la implementación; implementar hasta **`GREEN`** y refactorizar manteniendo pruebas en verde.
2. **Pruebas reales sin mocks de infraestructura:** Validar caché, colas BullMQ, Object Storage S3, PostgreSQL (`pgvector`), cifrado y seguridad contra servicios y protocolos reales en Docker/HTTP; mantener los puertos en `apps/api/src/core/ports/` libres de SDKs de nube (`eslint` Frontera 2).
3. **Verificador independiente en cambios de alto riesgo:** Cualquier cambio que toque migraciones/datos, seguridad, contratos compartidos, concurrencia, dependencias/CI o carezca de pruebas previas exige validación por un subagente verificador independiente en modo solo lectura (limitada estrictamente a los archivos y pruebas de la tarea) antes del commit final.
4. **Pruebas focalizadas por tarea individual:** Al trabajar una tarea específica (`MC-*`) y su re-verificación, ejecutar **únicamente** las pruebas unitarias e integración propias de esa tarea (por ejemplo `pnpm --filter @campusmente/api exec vitest run <spec-de-la-tarea>`), junto con formato (`prettier --check`), `typecheck` y `lint` sobre los archivos/paquetes modificados. **No** re-ejecutar suites de tareas previas ni compilar apps no afectadas (`next build`) entre tareas, y registrar el alcance exacto ejecutado en cada commit (`Conventional Commits`) y línea `Risk:`. No hacer `push` ni abrir PR sin autorización explícita.
5. **Verificación global solo al cierre final:** La batería global completa (`pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test`, `test:infra`, `test:db` y `test:integration` completos) se ejecuta **únicamente al cierre global** del bloque o feature (antes de integrar/`push`/PR) para validar no regresión cruzada sin ralentizar cada tarea.
