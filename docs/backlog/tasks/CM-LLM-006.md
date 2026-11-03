# CM-LLM-006 — Registrar telemetría técnica sin conversación

Bloque: F7. Estado inicial: **COMPLETADO**. Evidencia: [llm-006-technical-telemetry-without-conversation.md](../../evidencias/llm-006-technical-telemetry-without-conversation.md).

## Preparación

Dependencias: [CM-LLM-003](CM-LLM-003.md), [CM-LLM-004](CM-LLM-004.md), [CM-SEC-004](CM-SEC-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-LLM-09](../../02-requisitos-funcionales-campusmente.md), [RNF-LLM-10](../../03-requisitos-no-funcionales-campusmente.md), [HU-LLM-07](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Eventos tarea/versión/fuentes/clasificación/latencia/modelo; promptVersion opcional si bloqueo previo a seleccionar prompt; no texto/memoria personal.

## Verificación de aceptación

Bloqueo temprano se registra sin FK inexistente; logs/DB no contienen entradas/salidas completas.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-LLM-09/CA-01 | Se registra tipo de tarea, estado de respuesta, tiempo y resultado de filtros. |
| RF-LLM-09/CA-02 | Los administradores ven métricas agregadas, no conversaciones personales. |
| RNF-LLM-10/CA-01 | Los logs no contienen API keys, datos personales ni puntajes individuales. |
| RNF-LLM-10/CA-02 | Se puede analizar tasa de fallos, bloqueos y latencia sin leer conversaciones privadas. |
| HU-LLM-07/CA-01 | Escenario: Registrar uso técnico Dado que una solicitud LLM se procesa o bloquea Cuando termina el flujo Entonces el sistema registra tarea, estado, latencia, versión de prompt y resultado de filtros Sin guardar nombre, correo, puntajes ni texto libre completo por defecto. |

## Superficies de edición propuestas

- `prisma/**`
- `apps/api/src/orientation/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
