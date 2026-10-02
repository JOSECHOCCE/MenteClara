# CM-EVA-001 — Modelar versiones fijadas y contratos de evaluación

Bloque: F3. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-RUL-001](CM-RUL-001.md), [CM-RUL-002](CM-RUL-002.md), [CM-CRI-002](CM-CRI-002.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-EVAL-01](../../02-requisitos-funcionales-campusmente.md), [RF-EVAL-06](../../02-requisitos-funcionales-campusmente.md), [RF-RULE-07](../../02-requisitos-funcionales-campusmente.md), [HU-EVAL-01](../../05-historias-de-usuario-campusmente.md), [HU-EVAL-02](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Agregar vínculos assessment_instruments y reglas fijadas al inicio, revision optimista, respuestas/resultados; completar contratos draft y envío.

## Verificación de aceptación

Una evaluación referencia versiones inequívocas; no aceptar ítems de versión ajena ni cambiar configuración histórica.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-EVAL-01/CA-01 | La evaluación se asocia al estudiante autenticado. |
| RF-EVAL-01/CA-02 | El sistema informa que el resultado es orientativo y no diagnóstico. |
| RF-EVAL-01/CA-03 | El estudiante puede abandonar antes de enviar, sin procesar una clasificación final. |
| RF-EVAL-06/CA-01 | No se calcula un resultado si faltan respuestas obligatorias. |
| RF-EVAL-06/CA-02 | El sistema indica qué pregunta requiere atención sin revelar datos en notificaciones externas. |
| RF-EVAL-06/CA-03 | No se permiten valores fuera de rango. |
| RF-RULE-07/CA-01 | Cada evaluación procesada conserva identificador de versión de reglas. |
| RF-RULE-07/CA-02 | Se puede reconstruir qué configuración produjo una recomendación sin acceder a datos de otros usuarios. |
| HU-EVAL-01/CA-01 | Escenario: Inicio permitido Dado que el estudiante inició sesión y aceptó el consentimiento vigente Cuando selecciona iniciar evaluación Entonces el sistema crea una evaluación en borrador o inicia el flujo Y muestra que el resultado será orientativo y no diagnóstico. |
| HU-EVAL-01/CA-02 | Escenario: Consentimiento faltante Dado que el estudiante no tiene consentimiento vigente Cuando selecciona iniciar evaluación Entonces el sistema redirige al consentimiento Y no muestra preguntas hasta que exista aceptación. |
| HU-EVAL-02/CA-01 | Escenario: Respuesta válida Dado que el estudiante está en la sección PHQ-9 Cuando selecciona una opción válida para cada ítem requerido Entonces el sistema conserva las respuestas en el borrador Y permite continuar. |
| HU-EVAL-02/CA-02 | Escenario: Ítem faltante Dado que el estudiante no responde un ítem obligatorio Cuando intenta continuar o enviar Entonces el sistema señala el ítem faltante Y no calcula el resultado final. |
| HU-EVAL-02/CA-03 | Escenario: Señal crítica configurada Dado que el estudiante responde un ítem definido como crítico por regla aprobada Cuando guarda o envía la respuesta Entonces el sistema evalúa primero el protocolo de crisis Y no llama a Gemini para interpretar la respuesta. |

## Superficies de edición propuestas

- `prisma/**`
- `apps/api/src/assessment/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
