# CM-EVA-002 — Crear, leer y actualizar borradores propios

Bloque: F3. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-EVA-001](CM-EVA-001.md), [CM-IDN-010](CM-IDN-010.md), [CM-CRI-003](CM-CRI-003.md).

Gates: DEC-P02. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-EVAL-01](../../02-requisitos-funcionales-campusmente.md), [RF-EVAL-05](../../02-requisitos-funcionales-campusmente.md), [RF-EVAL-06](../../02-requisitos-funcionales-campusmente.md), [HU-EVAL-01](../../05-historias-de-usuario-campusmente.md), [HU-EVAL-02](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

POST/GET/PATCH assessment-drafts; validaciones parciales y ownership; señal crítica en guardado activa guía antes de resultado ordinario.

## Verificación de aceptación

Retomar conserva respuestas/versiones; PATCH de revision vieja 409; borrador no genera resultado/QR automáticamente.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-EVAL-01/CA-01 | La evaluación se asocia al estudiante autenticado. |
| RF-EVAL-01/CA-02 | El sistema informa que el resultado es orientativo y no diagnóstico. |
| RF-EVAL-01/CA-03 | El estudiante puede abandonar antes de enviar, sin procesar una clasificación final. |
| RF-EVAL-05/CA-01 | El estudiante puede continuar una evaluación no enviada. |
| RF-EVAL-05/CA-02 | La evaluación borrador no genera resultado, QR ni alerta final. |
| RF-EVAL-05/CA-03 | El estudiante puede eliminar un borrador. |
| RF-EVAL-06/CA-01 | No se calcula un resultado si faltan respuestas obligatorias. |
| RF-EVAL-06/CA-02 | El sistema indica qué pregunta requiere atención sin revelar datos en notificaciones externas. |
| RF-EVAL-06/CA-03 | No se permiten valores fuera de rango. |
| HU-EVAL-01/CA-01 | Escenario: Inicio permitido Dado que el estudiante inició sesión y aceptó el consentimiento vigente Cuando selecciona iniciar evaluación Entonces el sistema crea una evaluación en borrador o inicia el flujo Y muestra que el resultado será orientativo y no diagnóstico. |
| HU-EVAL-01/CA-02 | Escenario: Consentimiento faltante Dado que el estudiante no tiene consentimiento vigente Cuando selecciona iniciar evaluación Entonces el sistema redirige al consentimiento Y no muestra preguntas hasta que exista aceptación. |
| HU-EVAL-02/CA-01 | Escenario: Respuesta válida Dado que el estudiante está en la sección PHQ-9 Cuando selecciona una opción válida para cada ítem requerido Entonces el sistema conserva las respuestas en el borrador Y permite continuar. |
| HU-EVAL-02/CA-02 | Escenario: Ítem faltante Dado que el estudiante no responde un ítem obligatorio Cuando intenta continuar o enviar Entonces el sistema señala el ítem faltante Y no calcula el resultado final. |
| HU-EVAL-02/CA-03 | Escenario: Señal crítica configurada Dado que el estudiante responde un ítem definido como crítico por regla aprobada Cuando guarda o envía la respuesta Entonces el sistema evalúa primero el protocolo de crisis Y no llama a Gemini para interpretar la respuesta. |

## Superficies de edición propuestas

- `apps/api/src/assessment/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
