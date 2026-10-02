# CM-EVA-003 — Eliminar borrador y tratar versión retirada

Bloque: F3. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-EVA-002](CM-EVA-002.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-EVAL-05](../../02-requisitos-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

DELETE draft propio; una versión retirada exige reinicio informado; no recalificar ni borrar una evaluación procesada con esta ruta.

## Verificación de aceptación

DELETE procesado falla; dueño borra draft; retirada no aplica umbrales nuevos al borrador silenciosamente.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-EVAL-05/CA-01 | El estudiante puede continuar una evaluación no enviada. |
| RF-EVAL-05/CA-02 | La evaluación borrador no genera resultado, QR ni alerta final. |
| RF-EVAL-05/CA-03 | El estudiante puede eliminar un borrador. |

## Superficies de edición propuestas

- `apps/api/src/assessment/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
