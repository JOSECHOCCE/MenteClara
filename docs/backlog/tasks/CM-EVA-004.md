# CM-EVA-004 — Construir formulario PHQ-9 y guardado

Bloque: F3. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-EVA-002](CM-EVA-002.md), [CM-EVA-003](CM-EVA-003.md), [CM-FND-011](CM-FND-011.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-EVAL-02](../../02-requisitos-funcionales-campusmente.md), [RF-EVAL-05](../../02-requisitos-funcionales-campusmente.md), [RF-EVAL-06](../../02-requisitos-funcionales-campusmente.md), [RNF-USE-03](../../03-requisitos-no-funcionales-campusmente.md), [RNF-ACC-07](../../03-requisitos-no-funcionales-campusmente.md), [HU-EVAL-02](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Nueve ítems/opciones demo con referencia/periodo, progreso y estados guardado/error; reanudar; pantalla de crisis por respuesta marcada.

## Verificación de aceptación

Navegador recarga sin perder guardado confirmado; faltantes vinculados a pregunta; teclado completo.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-EVAL-02/CA-01 | Los nueve ítems se muestran en orden y con opciones válidas. |
| RF-EVAL-02/CA-02 | Cada respuesta usa un valor permitido por el instrumento. |
| RF-EVAL-02/CA-03 | El sistema detecta el ítem relacionado con autolesión para derivarlo al módulo de crisis según reglas configuradas. |
| RF-EVAL-02/CA-04 | El sistema no muestra una interpretación diagnóstica. |
| RF-EVAL-05/CA-01 | El estudiante puede continuar una evaluación no enviada. |
| RF-EVAL-05/CA-02 | La evaluación borrador no genera resultado, QR ni alerta final. |
| RF-EVAL-05/CA-03 | El estudiante puede eliminar un borrador. |
| RF-EVAL-06/CA-01 | No se calcula un resultado si faltan respuestas obligatorias. |
| RF-EVAL-06/CA-02 | El sistema indica qué pregunta requiere atención sin revelar datos en notificaciones externas. |
| RF-EVAL-06/CA-03 | No se permiten valores fuera de rango. |
| RNF-USE-03/CA-01 | Se muestra avance o número de pasos. |
| RNF-USE-03/CA-02 | Los errores se asocian a la pregunta correspondiente. |
| RNF-USE-03/CA-03 | El estudiante puede detenerse o guardar borrador si se implementa la función. |
| RNF-ACC-07/CA-01 | Las preguntas de evaluación deberán indicar claramente obligatoriedad, opciones, estado seleccionado y errores asociados. |
| HU-EVAL-02/CA-01 | Escenario: Respuesta válida Dado que el estudiante está en la sección PHQ-9 Cuando selecciona una opción válida para cada ítem requerido Entonces el sistema conserva las respuestas en el borrador Y permite continuar. |
| HU-EVAL-02/CA-02 | Escenario: Ítem faltante Dado que el estudiante no responde un ítem obligatorio Cuando intenta continuar o enviar Entonces el sistema señala el ítem faltante Y no calcula el resultado final. |
| HU-EVAL-02/CA-03 | Escenario: Señal crítica configurada Dado que el estudiante responde un ítem definido como crítico por regla aprobada Cuando guarda o envía la respuesta Entonces el sistema evalúa primero el protocolo de crisis Y no llama a Gemini para interpretar la respuesta. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
