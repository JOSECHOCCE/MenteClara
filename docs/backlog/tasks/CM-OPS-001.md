# CM-OPS-001 — Elegir hosting y correo público para demo externa

Bloque: F10. Estado inicial: **PLANIFICADO**. Estado final: **COMPLETADO**. Evidencia: `docs/evidencias/ops-001-hosting-email-decision.md`.

## Preparación

Dependencias: [CM-FND-009](CM-FND-009.md), [CM-FND-010](CM-FND-010.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [DOC-08](../../08-adr-campusmente.md), [DOC-16](../../16-despliegue-y-operacion-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Cerrar ADR018/019 con costos/capacidad HTTPS/cookies/DB/vector/correo; local sigue suficiente para empezar; no crear cuentas ni comprar sin autorización.

## Verificación de aceptación

Decisión documentada y límites; destino/credenciales faltantes quedan bloqueo del despliegue externo, no del desarrollo.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

Esta tarea deriva de contratos/arquitectura/operación; su verificación específica está definida arriba.

## Superficies de edición propuestas

- `docs/decisiones/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

- **Estado:** COMPLETADO.
- **Evidencia:** `docs/evidencias/ops-001-hosting-email-decision.md`.
- **Decisiones Formalizadas:** ADR-018 (correo) y ADR-019 (hosting) en `docs/decisiones/` y `docs/08-adr-campusmente.md`.
- **Pruebas Automatizadas:** `apps/api/test/ops-deployment-decision.api.spec.ts` (9/9 pasadas).
- **Límites Documentados:** Destino/credenciales de nube bajo bloqueo de despliegue externo `DESTINO-AUTORIZADO`, sin bloquear desarrollo local.
- **Siguiente tarea:** CM-OPS-002.
