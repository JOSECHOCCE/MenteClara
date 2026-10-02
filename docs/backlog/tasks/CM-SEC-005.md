# CM-SEC-005 — Implementar idempotencia transaccional

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-SEC-001](CM-SEC-001.md), [CM-SEC-003](CM-SEC-003.md), [CM-FND-005](CM-FND-005.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-REL-05](../../03-requisitos-no-funcionales-campusmente.md), [RNF-REL-06](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Persistir clave por usuario/ruta/hash del payload durante 24 h demo; resolver concurrentes; revalidar autorización y estado antes de replay sensible.

## Verificación de aceptación

Misma clave/payload no duplica; payload distinto da 409; estado revocado o rol retirado impide replay.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-REL-05/CA-01 | La creación, revocación y consulta de un QR debería ejecutarse de forma transaccional o consistente, evitando estados parcialmente guardados. |
| RNF-REL-06/CA-01 | Operaciones como el envío final de una evaluación o la consulta de QR deberían evitar duplicados ante reintentos de red. |

## Superficies de edición propuestas

- `apps/api/src/common/idempotency/**`
- `prisma/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
