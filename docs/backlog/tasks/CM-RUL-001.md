# CM-RUL-001 — Fijar catálogo/versiones de instrumentos

Bloque: F2. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-CNT-001](CM-CNT-001.md), [CM-IDN-005](CM-IDN-005.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-EVAL-02](../../02-requisitos-funcionales-campusmente.md), [RF-EVAL-03](../../02-requisitos-funcionales-campusmente.md), [RF-EVAL-04](../../02-requisitos-funcionales-campusmente.md), [HU-EVAL-02](../../05-historias-de-usuario-campusmente.md), [HU-EVAL-03](../../05-historias-de-usuario-campusmente.md), [HU-EVAL-04](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Modelo/versiones PHQ9 GAD7 y complementarias; origen/idioma/autorización real pendiente; fixtures sintéticos separados; contrato /instruments/active.

## Verificación de aceptación

Ítems únicos y opciones válidas; no mezclar versiones activas; texto sin fuente real queda marcado demo.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-EVAL-02/CA-01 | Los nueve ítems se muestran en orden y con opciones válidas. |
| RF-EVAL-02/CA-02 | Cada respuesta usa un valor permitido por el instrumento. |
| RF-EVAL-02/CA-03 | El sistema detecta el ítem relacionado con autolesión para derivarlo al módulo de crisis según reglas configuradas. |
| RF-EVAL-02/CA-04 | El sistema no muestra una interpretación diagnóstica. |
| RF-EVAL-03/CA-01 | Los siete ítems se muestran de forma completa. |
| RF-EVAL-03/CA-02 | Cada respuesta es validada antes de procesar el resultado. |
| RF-EVAL-03/CA-03 | El cálculo queda disponible para el motor de reglas local. |
| RF-EVAL-04/CA-01 | Las preguntas se identifican como complementarias. |
| RF-EVAL-04/CA-02 | El estudiante puede seleccionar “Prefiero no responder” cuando corresponda. |
| RF-EVAL-04/CA-03 | Las respuestas se usan únicamente para orientación permitida y ficha voluntaria. |
| HU-EVAL-02/CA-01 | Escenario: Respuesta válida Dado que el estudiante está en la sección PHQ-9 Cuando selecciona una opción válida para cada ítem requerido Entonces el sistema conserva las respuestas en el borrador Y permite continuar. |
| HU-EVAL-02/CA-02 | Escenario: Ítem faltante Dado que el estudiante no responde un ítem obligatorio Cuando intenta continuar o enviar Entonces el sistema señala el ítem faltante Y no calcula el resultado final. |
| HU-EVAL-02/CA-03 | Escenario: Señal crítica configurada Dado que el estudiante responde un ítem definido como crítico por regla aprobada Cuando guarda o envía la respuesta Entonces el sistema evalúa primero el protocolo de crisis Y no llama a Gemini para interpretar la respuesta. |
| HU-EVAL-03/CA-01 | Escenario: Respuestas completas Dado que el estudiante está en la sección GAD-7 Cuando responde los siete ítems con valores permitidos Entonces el sistema valida cada valor Y deja disponible el cálculo local del puntaje. |
| HU-EVAL-03/CA-02 | Escenario: Valor manipulado Dado que una solicitud incluye un valor fuera del rango permitido Cuando llega al backend Entonces el backend rechaza la respuesta Y no persiste un puntaje inválido. |
| HU-EVAL-04/CA-01 | Escenario: Respuesta opcional Dado que el estudiante visualiza una pregunta complementaria Cuando selecciona una respuesta o “Prefiero no responder” Entonces el sistema guarda la decisión Y permite continuar sin bloquear la evaluación. |
| HU-EVAL-04/CA-02 | Escenario: Uso limitado de información complementaria Dado que existen respuestas complementarias Cuando el sistema genera orientación Entonces puede recomendar recursos no clínicos relacionados Pero no cambia por sí sola una clasificación clínica del instrumento sin regla validada. |

## Superficies de edición propuestas

- `prisma/**`
- `apps/api/src/assessment/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
