# CM-CHK-001 — Persistir checklists con CRUD propio

Bloque: F4. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-IDN-010](CM-IDN-010.md), [CM-FND-005](CM-FND-005.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-SIM-06](../../02-requisitos-funcionales-campusmente.md), [HU-SIM-04](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Contratos crear/listar/detalle/patch/delete, revision, ownership e ítems editables; no compartir con profesional automáticamente.

## Verificación de aceptación

StudentB denegado; CRUD mantiene orden/marcado; borrado no afecta ficha/QR sin regla explícita.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-SIM-06/CA-01 | La checklist puede completarse sin usar el LLM. |
| RF-SIM-06/CA-02 | El estudiante puede editar y guardar su checklist. |
| RF-SIM-06/CA-03 | La checklist no se comparte automáticamente con nadie. |
| HU-SIM-04/CA-01 | Escenario: Crear checklist Dado que el estudiante abre la checklist Cuando agrega, marca o elimina elementos Entonces el sistema guarda la lista como privada. |
| HU-SIM-04/CA-02 | Escenario: No compartir automáticamente Dado que la checklist contiene notas del estudiante Cuando el estudiante genera un QR posteriormente Entonces la checklist no se comparte por defecto. |

## Superficies de edición propuestas

- `apps/api/src/simulator/**`
- `prisma/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
