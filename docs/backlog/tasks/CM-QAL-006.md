# CM-QAL-006 — Comprobar arquitectura y contratos completos

Bloque: F9. Estado inicial: **COMPLETADO**. Evidencia: [qal-006-architecture-and-contracts-verification.md](../../evidencias/qal-006-architecture-and-contracts-verification.md), [matriz-contratos-y-endpoints-completitud.md](../../arquitectura/matriz-contratos-y-endpoints-completitud.md).

## Preparación

Dependencias: [CM-LLM-009](CM-LLM-009.md), [CM-ADM-010](CM-ADM-010.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-MOD-01](../../03-requisitos-no-funcionales-campusmente.md), [RNF-MOD-02](../../03-requisitos-no-funcionales-campusmente.md), [RNF-MOD-06](../../03-requisitos-no-funcionales-campusmente.md), [RNF-MOD-07](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

OpenAPI paths/DTO/status/error/roles y cliente compartido; reglas de imports y frontera HTTP; C4/ADRs vs código actual.

## Verificación de aceptación

No endpoints documentados ausentes sin pendiente; no imports invertidos; lista diff contrato-real resuelta.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-MOD-01/CA-01 | El sistema deberá organizarse en módulos con responsabilidad clara: identidad, evaluación, reglas, crisis, orientación LLM, simulador, QR, panel profesional, contenido y administración. |
| RNF-MOD-02/CA-01 | Los módulos críticos deberán comunicarse mediante interfaces o contratos explícitos. El módulo LLM no deberá modificar directamente evaluaciones, decisiones de crisis ni datos QR. |
| RNF-MOD-06/CA-01 | Las APIs deberían estar documentadas con contratos de solicitud/respuesta, autenticación, códigos de error y permisos requeridos. |
| RNF-MOD-07/CA-01 | El proyecto debería aplicar convenciones de formato, análisis estático, revisiones asistidas por IA y revisión humana antes de fusionar cambios críticos. |

## Superficies de edición propuestas

- `packages/contracts/**`
- `tests/**`
- `docs/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

- **Estado:** COMPLETADO.
- **Fecha:** 2026-11-04.
- **Entorno de Verificación:** Node.js v22+, Vitest v3, pnpm.
- **Comandos Ejecutados:**
  - `pnpm --filter @campusmente/api test test/architecture-contracts.api.spec.ts` (12/12 pruebas pasadas en 1.69s).
  - `node scripts/check-boundaries.mjs` (0 violaciones de límites de capas).
- **Artefactos y Evidencias:**
  - Suite de pruebas arquitectónicas: `apps/api/test/architecture-contracts.api.spec.ts`.
  - Matriz de contratos y endpoints: `docs/arquitectura/matriz-contratos-y-endpoints-completitud.md`.
  - Evidencia formal: `docs/evidencias/qal-006-architecture-and-contracts-verification.md`.
- **Criterios Comprobados:** RNF-MOD-01/CA-01, RNF-MOD-02/CA-01, RNF-MOD-06/CA-01, RNF-MOD-07/CA-01, Spec S6.
- **Conclusión Técnica (Spec S6):**
  - Cero importaciones invertidas verificadas entre contratos, UI, frontend y backend.
  - El módulo de Orientación LLM opera mediante contratos sin mutar directamente evaluaciones, crisis ni datos QR.
  - Todos los 10 módulos canónicos y más de 45 endpoints documentados se encuentran plenamente cubiertos e implementados en controladores con control de acceso (@Roles, @Public o @CurrentUser).
  - La lista diff contrato-real quedó resuelta mediante alias canónicos y compatibilidad retroactiva.
