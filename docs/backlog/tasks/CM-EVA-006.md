# CM-EVA-006 — Procesar envío completo con prioridad de crisis

Bloque: F3. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-EVA-002](CM-EVA-002.md), [CM-RUL-005](CM-RUL-005.md), [CM-CRI-004](CM-CRI-004.md), [CM-SEC-005](CM-SEC-005.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-EVAL-07](../../02-requisitos-funcionales-campusmente.md), [RF-RULE-04](../../02-requisitos-funcionales-campusmente.md), [RF-CRISIS-05](../../02-requisitos-funcionales-campusmente.md), [HU-EVAL-05](../../05-historias-de-usuario-campusmente.md), [HU-CRISIS-01](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

POST /assessments con draftId opcional; versiones fijadas; transacción respuestas/resultados/evento; 422 CRISIS_ROUTED mantiene evidencia y cero Gemini.

## Verificación de aceptación

Completo válido produce 201; crítico produce guía 422 y sin orientación ordinaria; retry no duplica ni altera versión.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-EVAL-07/CA-01 | El estudiante ve un resumen de que enviará sus respuestas para procesamiento local. |
| RF-EVAL-07/CA-02 | El sistema procesa la evaluación solo después de la confirmación. |
| RF-EVAL-07/CA-03 | Tras el procesamiento, la evaluación queda marcada como completada y procesada. |
| RF-RULE-04/CA-01 | Una señal crítica activa el módulo M04 antes de cualquier llamada a Gemini. |
| RF-RULE-04/CA-02 | El sistema no minimiza ni contradice una señal crítica. |
| RF-RULE-04/CA-03 | La condición crítica queda registrada de forma mínima y segura. |
| RF-CRISIS-05/CA-01 | Las llamadas a Gemini quedan bloqueadas en contexto crítico. |
| RF-CRISIS-05/CA-02 | El usuario recibe una ruta fija de ayuda prioritaria. |
| RF-CRISIS-05/CA-03 | La decisión puede comprobarse mediante pruebas automatizadas. |
| HU-EVAL-05/CA-01 | Escenario: Envío confirmado sin señal crítica Dado que el estudiante respondió los campos obligatorios Y no se activa una regla crítica Cuando confirma el envío Entonces el motor local calcula PHQ-9 y GAD-7 en menos de un segundo Y el sistema guarda la evaluación procesada Y muestra un resultado orientativo. |
| HU-EVAL-05/CA-02 | Escenario: Señal crítica al enviar Dado que una respuesta activa una regla crítica Cuando el estudiante confirma el envío Entonces el sistema prioriza el protocolo de crisis Y no muestra la ruta ordinaria de resultado Y no envía datos a Gemini. |
| HU-CRISIS-01/CA-01 | Escenario: Prioridad de crisis en evaluación Dado que una respuesta activa una regla crítica configurada Cuando el sistema procesa la respuesta Entonces la pantalla de crisis se muestra antes de un resultado ordinario Y no se realiza una llamada a Gemini. |
| HU-CRISIS-01/CA-02 | Escenario: Prioridad de crisis en entrada LLM Dado que una entrada del copiloto activa una regla crítica Cuando el usuario intenta enviarla Entonces el sistema redirige al protocolo de crisis Y no transmite el texto a Gemini Free Tier. |

## Superficies de edición propuestas

- `apps/api/src/assessment/**`
- `apps/api/src/detection/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
