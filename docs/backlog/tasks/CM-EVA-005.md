# CM-EVA-005 — Construir formulario GAD-7 y complementarias

Bloque: F3. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-EVA-004](CM-EVA-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-EVAL-03](../../02-requisitos-funcionales-campusmente.md), [RF-EVAL-04](../../02-requisitos-funcionales-campusmente.md), [HU-EVAL-03](../../05-historias-de-usuario-campusmente.md), [HU-EVAL-04](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Siete ítems y complementarias de estrés/sueño/concentración/apoyo/funcionamiento; no respuesta permitida sin alterar puntaje instrumento.

## Verificación de aceptación

Rangos y obligatoriedad respetados; prefer-not-to-answer complementario no bloquea instrumentos completos.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-EVAL-03/CA-01 | Los siete ítems se muestran de forma completa. |
| RF-EVAL-03/CA-02 | Cada respuesta es validada antes de procesar el resultado. |
| RF-EVAL-03/CA-03 | El cálculo queda disponible para el motor de reglas local. |
| RF-EVAL-04/CA-01 | Las preguntas se identifican como complementarias. |
| RF-EVAL-04/CA-02 | El estudiante puede seleccionar “Prefiero no responder” cuando corresponda. |
| RF-EVAL-04/CA-03 | Las respuestas se usan únicamente para orientación permitida y ficha voluntaria. |
| HU-EVAL-03/CA-01 | Escenario: Respuestas completas Dado que el estudiante está en la sección GAD-7 Cuando responde los siete ítems con valores permitidos Entonces el sistema valida cada valor Y deja disponible el cálculo local del puntaje. |
| HU-EVAL-03/CA-02 | Escenario: Valor manipulado Dado que una solicitud incluye un valor fuera del rango permitido Cuando llega al backend Entonces el backend rechaza la respuesta Y no persiste un puntaje inválido. |
| HU-EVAL-04/CA-01 | Escenario: Respuesta opcional Dado que el estudiante visualiza una pregunta complementaria Cuando selecciona una respuesta o “Prefiero no responder” Entonces el sistema guarda la decisión Y permite continuar sin bloquear la evaluación. |
| HU-EVAL-04/CA-02 | Escenario: Uso limitado de información complementaria Dado que existen respuestas complementarias Cuando el sistema genera orientación Entonces puede recomendar recursos no clínicos relacionados Pero no cambia por sí sola una clasificación clínica del instrumento sin regla validada. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
