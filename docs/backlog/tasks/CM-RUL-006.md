# CM-RUL-006 — Construir panel de instrumentos y reglas

Bloque: F2. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-RUL-002](CM-RUL-002.md), [CM-FND-011](CM-FND-011.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-RULE-06](../../02-requisitos-funcionales-campusmente.md), [RF-RULE-07](../../02-requisitos-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

UI versión actual/nueva, validaciones, revisión/publicación/archivo y trazabilidad; distinguir demo y real.

## Verificación de aceptación

Reviewer gestiona versión sin editar código; admin no clínico denegado; error de configuración localizado.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-RULE-06/CA-01 | Las reglas no requieren cambiar código fuente para ajustes autorizados. |
| RF-RULE-06/CA-02 | Los cambios se validan antes de publicarse. |
| RF-RULE-06/CA-03 | Solo roles autorizados pueden modificar o aprobar reglas. |
| RF-RULE-07/CA-01 | Cada evaluación procesada conserva identificador de versión de reglas. |
| RF-RULE-07/CA-02 | Se puede reconstruir qué configuración produjo una recomendación sin acceder a datos de otros usuarios. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
