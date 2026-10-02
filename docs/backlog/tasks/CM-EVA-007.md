# CM-EVA-007 — Construir confirmación y resultado local

Bloque: F3. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-EVA-006](CM-EVA-006.md), [CM-CRI-005](CM-CRI-005.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-EVAL-07](../../02-requisitos-funcionales-campusmente.md), [RF-RULE-03](../../02-requisitos-funcionales-campusmente.md), [RF-RULE-05](../../02-requisitos-funcionales-campusmente.md), [RNF-EXP-01](../../03-requisitos-no-funcionales-campusmente.md), [HU-EVAL-05](../../05-historias-de-usuario-campusmente.md), [RNF-USE-04](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Confirmación explícita antes de envío; resultado con límites fuentes/versión y acciones biblioteca/simulador/ficha; ruta crítica prioritaria.

## Verificación de aceptación

Cancelar no procesa; score calculado local y aviso visible; JSON422 crítico se presenta como guía, no error genérico.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-EVAL-07/CA-01 | El estudiante ve un resumen de que enviará sus respuestas para procesamiento local. |
| RF-EVAL-07/CA-02 | El sistema procesa la evaluación solo después de la confirmación. |
| RF-EVAL-07/CA-03 | Tras el procesamiento, la evaluación queda marcada como completada y procesada. |
| RF-RULE-03/CA-01 | La pantalla usa expresiones como “señales”, “resultado orientativo” o “recomendación”. |
| RF-RULE-03/CA-02 | La pantalla evita frases diagnósticas. |
| RF-RULE-03/CA-03 | Para niveles moderados o altos se ofrece orientación para acudir al servicio presencial y el simulador de primera visita. |
| RF-RULE-03/CA-04 | El resultado se puede utilizar como insumo opcional para una ficha y pase QR, previo consentimiento. |
| RF-RULE-05/CA-01 | La explicación incluye límites de no diagnóstico. |
| RF-RULE-05/CA-02 | La explicación diferencia recursos informativos, orientación y atención profesional. |
| RF-RULE-05/CA-03 | La explicación se adapta al nivel orientativo sin usar lenguaje estigmatizante. |
| RNF-USE-04/CA-01 | El usuario deberá poder revisar decisiones sensibles antes de confirmarlas: envío de evaluación, creación de QR, campos a compartir, revocación y eliminación. |
| RNF-EXP-01/CA-01 | El resultado de evaluación deberá mostrar que se basa en cuestionarios y reglas configuradas, explicar su naturaleza orientativa y sugerir acciones sin realizar diagnóstico. |
| HU-EVAL-05/CA-01 | Escenario: Envío confirmado sin señal crítica Dado que el estudiante respondió los campos obligatorios Y no se activa una regla crítica Cuando confirma el envío Entonces el motor local calcula PHQ-9 y GAD-7 en menos de un segundo Y el sistema guarda la evaluación procesada Y muestra un resultado orientativo. |
| HU-EVAL-05/CA-02 | Escenario: Señal crítica al enviar Dado que una respuesta activa una regla crítica Cuando el estudiante confirma el envío Entonces el sistema prioriza el protocolo de crisis Y no muestra la ruta ordinaria de resultado Y no envía datos a Gemini. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
