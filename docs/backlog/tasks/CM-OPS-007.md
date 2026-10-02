# CM-OPS-007 — Ensayar rollback y respuesta a incidentes

Bloque: F10. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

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

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
