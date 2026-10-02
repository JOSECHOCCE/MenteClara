# CM-RUL-003 — Calcular PHQ-9 localmente

Bloque: F2. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-RUL-001](CM-RUL-001.md), [CM-FND-007](CM-FND-007.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-RULE-01](../../02-requisitos-funcionales-campusmente.md), [RNF-REL-01](../../03-requisitos-no-funcionales-campusmente.md), [HU-EVAL-05](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Servicio puro de suma con rangos/opciones del instrumento; rechazar faltantes/duplicados y separar crisis de puntuación.

## Verificación de aceptación

Mínimos/máximos/intermedios y inválidos contra fixtures independientes; contador proveedor cero.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-RULE-01/CA-01 | El cálculo se realiza sin enviar respuestas a Gemini. |
| RF-RULE-01/CA-02 | Las pruebas unitarias cubren puntaje mínimo, máximo y combinaciones representativas. |
| RF-RULE-01/CA-03 | El resultado se conserva con la versión del cuestionario y regla utilizada. |
| RNF-REL-01/CA-01 | La implementación de PHQ-9 y GAD-7 deberá contar con pruebas unitarias para valores mínimos, máximos, valores intermedios, respuestas inválidas y cálculo repetido. |
| HU-EVAL-05/CA-01 | Escenario: Envío confirmado sin señal crítica Dado que el estudiante respondió los campos obligatorios Y no se activa una regla crítica Cuando confirma el envío Entonces el motor local calcula PHQ-9 y GAD-7 en menos de un segundo Y el sistema guarda la evaluación procesada Y muestra un resultado orientativo. |
| HU-EVAL-05/CA-02 | Escenario: Señal crítica al enviar Dado que una respuesta activa una regla crítica Cuando el estudiante confirma el envío Entonces el sistema prioriza el protocolo de crisis Y no muestra la ruta ordinaria de resultado Y no envía datos a Gemini. |

## Superficies de edición propuestas

- `apps/api/src/detection/domain/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
