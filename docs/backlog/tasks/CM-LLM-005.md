# CM-LLM-005 — Gestionar fallos, timeout y fallback útil

Bloque: F7. Estado inicial: **COMPLETADO**. Evidencia: [llm-005-gemini-contingency-and-fallback.md](../../evidencias/llm-005-gemini-contingency-and-fallback.md).

## Preparación

Dependencias: [CM-LLM-003](CM-LLM-003.md), [CM-LLM-004](CM-LLM-004.md), [CM-RAG-004](CM-RAG-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-LLM-08](../../02-requisitos-funcionales-campusmente.md), [RNF-LLM-08](../../03-requisitos-no-funcionales-campusmente.md), [RNF-DISP-02](../../03-requisitos-no-funcionales-campusmente.md), [RNF-DISP-03](../../03-requisitos-no-funcionales-campusmente.md), [RNF-DISP-04](../../03-requisitos-no-funcionales-campusmente.md), [RNF-PERF-07](../../03-requisitos-no-funcionales-campusmente.md), [HU-LLM-06](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Timeout/429/5xx/circuito/cuota/fuente insuficiente; progreso o alternativa<=10s demo; no bloquear biblioteca/simulador/ficha.

## Verificación de aceptación

Fallas simuladas mantienen flujos no IA; estado FALLBACK/MOCK explícito, sin respuesta falsamente atribuida a Gemini.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-LLM-08/CA-01 | El usuario recibe un mensaje claro sin detalles internos ni secretos. |
| RF-LLM-08/CA-02 | Los recursos, simulador, resultados y crisis continúan disponibles sin Gemini. |
| RF-LLM-08/CA-03 | El error queda registrado para administración técnica. |
| RNF-LLM-08/CA-01 | Una prueba que simula indisponibilidad de Gemini no interrumpe módulos no IA. |
| RNF-LLM-08/CA-02 | El usuario recibe una explicación breve y una alternativa manual. |
| RNF-PERF-07/CA-01 | El sistema debería mostrar una respuesta del copiloto o un estado de progreso en menos de **10 segundos**. Si se excede ese tiempo, deberá mostrar una alternativa o mensaje de reintento seguro. |
| RNF-DISP-02/CA-01 | El cálculo de cuestionarios, resultados, simulador, biblioteca y gestión QR deberán permanecer funcionales cuando Gemini no responda. |
| RNF-DISP-03/CA-01 | El sistema deberá degradarse por capas:  ```text Falla Gemini → se desactiva solo copiloto y se ofrecen alternativas manuales. Falla RAG → se muestran recursos aprobados de forma directa. Falla analítica → evaluación, crisis y QR continúan. Falla módulo no crítico → se protege flujo de seguridad y orientación principal. ``` |
| RNF-DISP-04/CA-01 | Cuando una función no esté disponible, el sistema deberá informar con un mensaje comprensible y evitar exponer detalles técnicos, secretos o datos internos. |
| HU-LLM-06/CA-01 | Escenario: Servicio no disponible Dado que Gemini devuelve error o excede la cuota Cuando el estudiante usa una tarea del copiloto Entonces el sistema muestra un mensaje claro sin detalles internos Y ofrece recursos, simulador o ficha manual. |
| HU-LLM-06/CA-02 | Escenario: Módulos no IA disponibles Dado que Gemini está caído Cuando el estudiante inicia evaluación o genera QR Entonces esas funciones siguen operativas. |

## Superficies de edición propuestas

- `apps/api/src/orientation/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
