# CM-FIN-001 — Comprobar cobertura final de toda Fase 1

Bloque: F11. Estado: **COMPLETADO**. Evidencia: [fin-001-fase-1-final-coverage](../../evidencias/fin-001-fase-1-final-coverage.md).

## Preparación

Dependencias: [CM-FND-001](CM-FND-001.md), [CM-FND-002](CM-FND-002.md), [CM-FND-003](CM-FND-003.md), [CM-FND-004](CM-FND-004.md), [CM-FND-005](CM-FND-005.md), [CM-FND-006](CM-FND-006.md), [CM-FND-007](CM-FND-007.md), [CM-FND-008](CM-FND-008.md), [CM-FND-009](CM-FND-009.md), [CM-FND-010](CM-FND-010.md), [CM-FND-011](CM-FND-011.md), [CM-FND-012](CM-FND-012.md), [CM-SEC-001](CM-SEC-001.md), [CM-SEC-002](CM-SEC-002.md), [CM-SEC-003](CM-SEC-003.md), [CM-SEC-004](CM-SEC-004.md), [CM-SEC-005](CM-SEC-005.md), [CM-SEC-006](CM-SEC-006.md), [CM-SEC-007](CM-SEC-007.md), [CM-IDN-001](CM-IDN-001.md), [CM-IDN-002](CM-IDN-002.md), [CM-IDN-003](CM-IDN-003.md), [CM-IDN-004](CM-IDN-004.md), [CM-IDN-005](CM-IDN-005.md), [CM-IDN-006](CM-IDN-006.md), [CM-IDN-007](CM-IDN-007.md), [CM-IDN-008](CM-IDN-008.md), [CM-IDN-009](CM-IDN-009.md), [CM-IDN-010](CM-IDN-010.md), [CM-IDN-011](CM-IDN-011.md), [CM-IDN-012](CM-IDN-012.md), [CM-IDN-013](CM-IDN-013.md), [CM-CNT-001](CM-CNT-001.md), [CM-CNT-002](CM-CNT-002.md), [CM-CNT-003](CM-CNT-003.md), [CM-CNT-004](CM-CNT-004.md), [CM-CNT-005](CM-CNT-005.md), [CM-CNT-006](CM-CNT-006.md), [CM-CNT-007](CM-CNT-007.md), [CM-CNT-008](CM-CNT-008.md), [CM-RUL-001](CM-RUL-001.md), [CM-RUL-002](CM-RUL-002.md), [CM-RUL-003](CM-RUL-003.md), [CM-RUL-004](CM-RUL-004.md), [CM-RUL-005](CM-RUL-005.md), [CM-RUL-006](CM-RUL-006.md), [CM-CRI-001](CM-CRI-001.md), [CM-CRI-002](CM-CRI-002.md), [CM-CRI-003](CM-CRI-003.md), [CM-CRI-004](CM-CRI-004.md), [CM-CRI-005](CM-CRI-005.md), [CM-CRI-006](CM-CRI-006.md), [CM-EVA-001](CM-EVA-001.md), [CM-EVA-002](CM-EVA-002.md), [CM-EVA-003](CM-EVA-003.md), [CM-EVA-004](CM-EVA-004.md), [CM-EVA-005](CM-EVA-005.md), [CM-EVA-006](CM-EVA-006.md), [CM-EVA-007](CM-EVA-007.md), [CM-EVA-008](CM-EVA-008.md), [CM-EVA-009](CM-EVA-009.md), [CM-SIM-001](CM-SIM-001.md), [CM-SIM-002](CM-SIM-002.md), [CM-SIM-003](CM-SIM-003.md), [CM-SIM-004](CM-SIM-004.md), [CM-CHK-001](CM-CHK-001.md), [CM-CHK-002](CM-CHK-002.md), [CM-FIC-001](CM-FIC-001.md), [CM-FIC-002](CM-FIC-002.md), [CM-QRP-001](CM-QRP-001.md), [CM-QRP-002](CM-QRP-002.md), [CM-QRP-003](CM-QRP-003.md), [CM-QRP-004](CM-QRP-004.md), [CM-QRP-005](CM-QRP-005.md), [CM-QRP-006](CM-QRP-006.md), [CM-QRP-007](CM-QRP-007.md), [CM-QRP-008](CM-QRP-008.md), [CM-QRP-009](CM-QRP-009.md), [CM-QRP-010](CM-QRP-010.md), [CM-PSY-001](CM-PSY-001.md), [CM-PSY-002](CM-PSY-002.md), [CM-PSY-003](CM-PSY-003.md), [CM-PSY-004](CM-PSY-004.md), [CM-PSY-005](CM-PSY-005.md), [CM-PSY-006](CM-PSY-006.md), [CM-RAG-001](CM-RAG-001.md), [CM-RAG-002](CM-RAG-002.md), [CM-RAG-003](CM-RAG-003.md), [CM-RAG-004](CM-RAG-004.md), [CM-LLM-001](CM-LLM-001.md), [CM-LLM-002](CM-LLM-002.md), [CM-LLM-003](CM-LLM-003.md), [CM-LLM-004](CM-LLM-004.md), [CM-LLM-005](CM-LLM-005.md), [CM-LLM-006](CM-LLM-006.md), [CM-LLM-007](CM-LLM-007.md), [CM-LLM-008](CM-LLM-008.md), [CM-LLM-009](CM-LLM-009.md), [CM-LLM-010](CM-LLM-010.md), [CM-LLM-011](CM-LLM-011.md), [CM-ADM-001](CM-ADM-001.md), [CM-ADM-002](CM-ADM-002.md), [CM-ADM-003](CM-ADM-003.md), [CM-ADM-004](CM-ADM-004.md), [CM-ADM-005](CM-ADM-005.md), [CM-ADM-006](CM-ADM-006.md), [CM-ADM-007](CM-ADM-007.md), [CM-ADM-008](CM-ADM-008.md), [CM-ADM-009](CM-ADM-009.md), [CM-ADM-010](CM-ADM-010.md), [CM-ADM-011](CM-ADM-011.md), [CM-QAL-001](CM-QAL-001.md), [CM-QAL-002](CM-QAL-002.md), [CM-QAL-003](CM-QAL-003.md), [CM-QAL-004](CM-QAL-004.md), [CM-QAL-005](CM-QAL-005.md), [CM-QAL-006](CM-QAL-006.md), [CM-QAL-007](CM-QAL-007.md), [CM-QAL-008](CM-QAL-008.md), [CM-OPS-001](CM-OPS-001.md), [CM-OPS-002](CM-OPS-002.md), [CM-OPS-003](CM-OPS-003.md), [CM-OPS-004](CM-OPS-004.md), [CM-OPS-005](CM-OPS-005.md), [CM-OPS-007](CM-OPS-007.md), [CM-OPS-008](CM-OPS-008.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [DOC-24](../../24-matriz-cobertura.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Reconciliar cada RF RNF HU CU y criterio original con tareas/verificación; pendientes no se ocultan; no declarar completo por terminar P0.

## Verificación de aceptación

Todos IDs planificados con implementación/evidencia y defectos bloqueantes cero; cualquier pendiente mantiene Fase 1 incompleta.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

Esta tarea deriva de contratos/arquitectura/operación; su verificación específica está definida arriba.

## Superficies de edición propuestas

- `docs/backlog/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
