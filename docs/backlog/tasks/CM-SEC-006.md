# CM-SEC-006 — Configurar rate limits sin bloquear ayuda por cuota LLM

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-SEC-003](CM-SEC-003.md), [CM-SEC-004](CM-SEC-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-SEC-06](../../03-requisitos-no-funcionales-campusmente.md), [RNF-LLM-09](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Límites separados login/reset/QR/LLM y transporte; comprobar señal crítica válida antes de cuota LLM; respuestas genéricas.

## Verificación de aceptación

429 ordinario mantiene rutas no LLM; entrada crítica válida se enruta aun con cuota LLM agotada.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-SEC-06/CA-01 | La aplicación aplica límites de tasa configurables. |
| RNF-SEC-06/CA-02 | Los bloqueos temporales no exponen si una cuenta existe. |
| RNF-SEC-06/CA-03 | Los eventos repetitivos sospechosos quedan registrados. |
| RNF-LLM-09/CA-01 | Se configura un máximo de solicitudes por período. |
| RNF-LLM-09/CA-02 | Al superar el límite, el sistema no muestra error técnico ni bloquea otros módulos. |
| RNF-LLM-09/CA-03 | Se ofrecen recursos o ficha manual como alternativa. |

## Superficies de edición propuestas

- `apps/api/src/common/**`
- `apps/api/src/identity/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
