# CM-CHK-002 — Construir checklist editable y privada

Bloque: F4. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-CHK-001](CM-CHK-001.md), [CM-SIM-003](CM-SIM-003.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-SIM-06](../../02-requisitos-funcionales-campusmente.md), [RNF-USE-04](../../03-requisitos-no-funcionales-campusmente.md), [HU-SIM-04](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Sugerencias motivos/preguntas/ubicación/horario validado/documentos/QR opcional; crear editar marcar guardar eliminar sin LLM.

## Verificación de aceptación

Navegador persiste cambios al recargar; campos institucionales no confirmados se etiquetan demo.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-SIM-06/CA-01 | La checklist puede completarse sin usar el LLM. |
| RF-SIM-06/CA-02 | El estudiante puede editar y guardar su checklist. |
| RF-SIM-06/CA-03 | La checklist no se comparte automáticamente con nadie. |
| RNF-USE-04/CA-01 | El usuario deberá poder revisar decisiones sensibles antes de confirmarlas: envío de evaluación, creación de QR, campos a compartir, revocación y eliminación. |
| HU-SIM-04/CA-01 | Escenario: Crear checklist Dado que el estudiante abre la checklist Cuando agrega, marca o elimina elementos Entonces el sistema guarda la lista como privada. |
| HU-SIM-04/CA-02 | Escenario: No compartir automáticamente Dado que la checklist contiene notas del estudiante Cuando el estudiante genera un QR posteriormente Entonces la checklist no se comparte por defecto. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
