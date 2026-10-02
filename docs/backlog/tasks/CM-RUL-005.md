# CM-RUL-005 — Clasificar y explicar con plantillas versionadas

Bloque: F2. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-RUL-002](CM-RUL-002.md), [CM-RUL-003](CM-RUL-003.md), [CM-RUL-004](CM-RUL-004.md), [CM-CNT-004](CM-CNT-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-RULE-03](../../02-requisitos-funcionales-campusmente.md), [RF-RULE-05](../../02-requisitos-funcionales-campusmente.md), [RF-RULE-07](../../02-requisitos-funcionales-campusmente.md), [RNF-EXP-01](../../03-requisitos-no-funcionales-campusmente.md), [RNF-EXP-02](../../03-requisitos-no-funcionales-campusmente.md), [HU-EVAL-05](../../05-historias-de-usuario-campusmente.md), [RNF-AUD-04](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Clasificación por instrumento y recomendaciones de contenido vigente; conservar score/regla/plantilla/fuente; explicación individual local.

## Verificación de aceptación

Límites de configuración revisados dan clasificación esperada; sin plantilla aprobada no inventa; score nunca entra al proveedor.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-RULE-03/CA-01 | La pantalla usa expresiones como “señales”, “resultado orientativo” o “recomendación”. |
| RF-RULE-03/CA-02 | La pantalla evita frases diagnósticas. |
| RF-RULE-03/CA-03 | Para niveles moderados o altos se ofrece orientación para acudir al servicio presencial y el simulador de primera visita. |
| RF-RULE-03/CA-04 | El resultado se puede utilizar como insumo opcional para una ficha y pase QR, previo consentimiento. |
| RF-RULE-05/CA-01 | La explicación incluye límites de no diagnóstico. |
| RF-RULE-05/CA-02 | La explicación diferencia recursos informativos, orientación y atención profesional. |
| RF-RULE-05/CA-03 | La explicación se adapta al nivel orientativo sin usar lenguaje estigmatizante. |
| RF-RULE-07/CA-01 | Cada evaluación procesada conserva identificador de versión de reglas. |
| RF-RULE-07/CA-02 | Se puede reconstruir qué configuración produjo una recomendación sin acceder a datos de otros usuarios. |
| RNF-AUD-04/CA-01 | Cada resultado orientativo deberá poder vincularse internamente con la versión de instrumento, regla y contenido utilizada. Cada recurso publicado deberá vincularse con fuente y revisor. |
| RNF-EXP-01/CA-01 | El resultado de evaluación deberá mostrar que se basa en cuestionarios y reglas configuradas, explicar su naturaleza orientativa y sugerir acciones sin realizar diagnóstico. |
| RNF-EXP-02/CA-01 | La interfaz deberá distinguir entre resultados calculados por reglas deterministas locales y texto de orientación generado o asistido por LLM. |
| HU-EVAL-05/CA-01 | Escenario: Envío confirmado sin señal crítica Dado que el estudiante respondió los campos obligatorios Y no se activa una regla crítica Cuando confirma el envío Entonces el motor local calcula PHQ-9 y GAD-7 en menos de un segundo Y el sistema guarda la evaluación procesada Y muestra un resultado orientativo. |
| HU-EVAL-05/CA-02 | Escenario: Señal crítica al enviar Dado que una respuesta activa una regla crítica Cuando el estudiante confirma el envío Entonces el sistema prioriza el protocolo de crisis Y no muestra la ruta ordinaria de resultado Y no envía datos a Gemini. |

## Superficies de edición propuestas

- `apps/api/src/detection/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
