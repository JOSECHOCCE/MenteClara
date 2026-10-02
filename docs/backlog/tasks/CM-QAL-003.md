# CM-QAL-003 — Verificar conexión lenta y reintentos

Bloque: F9. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-EVA-009](CM-EVA-009.md), [CM-CHK-002](CM-CHK-002.md), [CM-QRP-010](CM-QRP-010.md), [CM-LLM-008](CM-LLM-008.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-PERF-08](../../03-requisitos-no-funcionales-campusmente.md), [RNF-USE-06](../../03-requisitos-no-funcionales-campusmente.md), [RNF-USE-07](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Simular offline/latencia/dobleclick/reintento; preservar guardado confirmado y avisar pérdida; no persistir datos en cache pública.

## Verificación de aceptación

Borrador/checklist/ficha no pierden confirmado; QR/envío no duplicados; error no expone stack.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-PERF-08/CA-01 | La interfaz debería mantener formularios estables ante conectividad lenta; no deberá perder respuestas confirmadas sin informar al usuario. |
| RNF-USE-06/CA-01 | El sistema deberá comunicar cargas, éxito, errores, guardado, expiración QR, bloqueo LLM y estado de crisis con mensajes visibles y comprensibles. |
| RNF-USE-07/CA-01 | La interfaz deberá prevenir acciones irreversibles o sensibles accidentales mediante confirmaciones, vistas previas y valores seguros por defecto. |

## Superficies de edición propuestas

- `tests/e2e/**`
- `apps/web/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
