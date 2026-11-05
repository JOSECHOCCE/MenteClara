# CM-OPS-007 — Ensayar rollback y respuesta a incidentes

Bloque: F10. Estado final: **COMPLETADO**. Evidencia: `docs/evidencias/ops-007-incident-response-rollback.md`.

## Preparación

Dependencias: [CM-OPS-002](CM-OPS-002.md), [CM-OPS-005](CM-OPS-005.md), [CM-ADM-010](CM-ADM-010.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-DISP-06](../../03-requisitos-no-funcionales-campusmente.md), [DOC-12](../../12-seguridad-y-privacidad-campusmente.md), [DOC-16](../../16-despliegue-y-operacion-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Runbooks secrets/QR/LLM/crisis; rollback app y compatibilidad DB; comandos destructivos limitados al entorno demo y confirmaciones reales.

## Verificación de aceptación

Ejercicio sintético restaura servicio; registrar acciones/evidencia sin datos; no asumir rollback migración automático.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-DISP-06/CA-01 | El proyecto debería demostrar o documentar un procedimiento de restauración en un ambiente de prueba con datos ficticios. |

## Superficies de edición propuestas

- `docs/operacion/**`
- `scripts/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

- **Estado:** COMPLETADO.
- **Fecha de cierre:** 2026-11-04.
- **Rama:** `feature/f10-operations-deployment`.
- **Línea de Riesgo:** `Risk: none`.
- **Evidencia formal:** [`docs/evidencias/ops-007-incident-response-rollback.md`](../../evidencias/ops-007-incident-response-rollback.md).
- **Runbook Operacional:** [`docs/operacion/runbooks-incidentes-y-rollback.md`](../../operacion/runbooks-incidentes-y-rollback.md) (`RUNBOOK-OPS-007-INC`).
- **Motor CLI de Simulacro:** [`scripts/incident-drill.mjs`](../../../scripts/incident-drill.mjs).
- **Comandos de verificación ejecutados:**
  - `pnpm --filter @campusmente/api test test/ops-incident-rollback.api.spec.ts` (10/10 passed).
  - `node scripts/incident-drill.mjs` (100% de simulacros operacionales aprobados).
  - `node scripts/check-boundaries.mjs` (límites arquitectónicos respetados).
  - `node scripts/scan-secrets.mjs` (0 fugas de secretos en git y bundles estáticos).
- **Criterios comprobados:**
  - `RNF-DISP-06/CA-01`: Procedimiento demostrado y documentado de restauración en ambiente de prueba con datos ficticios.
  - Invariante Spec S6: Principio de no asumir rollback automático de migraciones (restauración deliberada desde backup o migración hacia adelante compatible).
  - Playbook Secreto Expuesto: Rotación, revocación e invalidación masiva sin filtrar credenciales en bitácora de incidentes.
  - Playbook QR Comprometido: Retiro de clave (*old-key retirement*) y respuesta segura HTTP 503 (`QR_CRYPTO_KEY_UNAVAILABLE`).
  - Playbook Caída LLM: Adaptador de contingencia `GeminiFallbackService` con cálculo psicométrico local asegurado y orientación no diagnóstica.
  - Playbook Protocolo de Crisis: Desvío prioritario a ayuda humana (Línea 113 Minsa / Bienestar UNSCH 066-312230) con suspensión estricta de IA generativa.
  - Seguridad en entorno demo: Bloqueo de simulacros destructivos en entornos de producción no autorizados (`ACCESO_DENEGADO`).
  - Cero datos de salud en bitácora técnica: Cumplimiento de Ley N° 30947 y Ley N° 29733 mediante `assertIncidentClean`.
