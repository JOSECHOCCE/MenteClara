# CM-OPS-008 — Consolidar manuales y demostración completa

Bloque: F10. Estado final: **COMPLETADO**. Evidencia: `docs/evidencias/ops-008-manuals-demo-consolidation.md`.

## Preparación

Dependencias: [CM-QAL-007](CM-QAL-007.md), [CM-OPS-005](CM-OPS-005.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [HU-QA-10](../../05-historias-de-usuario-campusmente.md), [DOC-17](../../17-manual-de-usuario-campusmente.md), [DOC-18](../../18-manual-administrador-y-profesional-campusmente.md), [DOC-19](../../19-manual-demostracion-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Actualizar manuales a rutas/UI reales; guion caso ordinario/crítico/QR/profesional/seis tareas/admin; diagramas renderizados y Plan B.

## Verificación de aceptación

Demo ensayada sintética, manual coincide app; capturas de resultados ejecutados sin PASS anticipado.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| HU-QA-10/CA-01 | Escenario: Datos sintéticos Dado que se carga el ambiente de demostración Cuando se revisan usuarios, evaluaciones, fichas y QR Entonces todos los datos son ficticios y claramente identificados como demo. |
| HU-QA-10/CA-02 | Escenario: Guion de demostración Dado que se prepara presentación Cuando se ejecuta el guion Entonces se demuestra como mínimo registro, evaluación segura, crisis simulada, simulador, QR, consulta profesional y límite/degradación LLM. |

## Superficies de edición propuestas

- `docs/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

- **Estado:** COMPLETADO.
- **Fecha de cierre:** 2026-11-04.
- **Rama:** `feature/f10-operations-deployment`.
- **Línea de Riesgo:** `Risk: none`.
- **Evidencia formal:** [`docs/evidencias/ops-008-manuals-demo-consolidation.md`](../../evidencias/ops-008-manuals-demo-consolidation.md).
- **Manuales consolidados:**
  - Estudiante: [`docs/manuales/manual-estudiante.md`](../../manuales/manual-estudiante.md) (`MAN-OPS-008-EST`).
  - Profesional y Admin: [`docs/manuales/manual-profesional-y-admin.md`](../../manuales/manual-profesional-y-admin.md) (`MAN-OPS-008-PRO`).
  - Guion de demostración y Plan B: [`docs/manuales/guion-demostracion-y-plan-b.md`](../../manuales/guion-demostracion-y-plan-b.md) (`GUIA-OPS-008-DEMO`).
- **Motor CLI de Ensayo:** [`scripts/demo-drill.mjs`](../../../scripts/demo-drill.mjs).
- **Comandos de verificación ejecutados:**
  - `pnpm --filter @campusmente/api test test/ops-manuals-demo.api.spec.ts` (10/10 passed).
  - `node scripts/demo-drill.mjs` (100% de etapas del guion aprobadas sin PASS anticipado).
  - `node scripts/check-boundaries.mjs` (límites arquitectónicos respetados).
  - `node scripts/scan-secrets.mjs` (0 fugas de secretos en git y bundles estáticos).
- **Criterios comprobados:**
  - `HU-QA-10/CA-01`: Cuentas y datos 100% sintéticos identificados claramente para demo académica.
  - `HU-QA-10/CA-02`: Guion de demostración estructurado en 6 etapas ordenadas más Plan B de contingencia ante fallos externos.
  - Coincidencia con rutas reales del frontend en Next.js (`/login`, `/consent`, `/dashboard/student`, `/dashboard/psychologist`, `/dashboard/admin`, `/privacidad`).
  - Formalización del principio de aislamiento clínico por arquitectura para administradores (`RNF-SEC-01`).
  - Ausencia de PASS anticipado: verificación basada en ejecuciones y aserciones observables.
