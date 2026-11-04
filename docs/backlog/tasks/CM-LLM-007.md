# CM-LLM-007 — Integrar pipeline completo y endpoint guiado

Bloque: F7. Estado inicial: **COMPLETADO**. Evidencia: [llm-007-pipeline-integration-and-decision-contracts.md](../../evidencias/llm-007-pipeline-integration-and-decision-contracts.md).

## Preparación

Dependencias: [CM-LLM-005](CM-LLM-005.md), [CM-LLM-006](CM-LLM-006.md), [CM-IDN-010](CM-IDN-010.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-LLM-02](../../02-requisitos-funcionales-campusmente.md), [RF-LLM-03](../../02-requisitos-funcionales-campusmente.md), [RF-LLM-04](../../02-requisitos-funcionales-campusmente.md), [HU-LLM-02](../../05-historias-de-usuario-campusmente.md), [HU-LLM-04](../../05-historias-de-usuario-campusmente.md), [HU-LLM-05](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

POST orientation/tasks/:taskCode con contexto general; orden 11 obligatorio; esquema crisis/fallback/success; sin acceso directo proveedor a herramientas.

## Verificación de aceptación

Contrato integración por cada decisión de entrada/salida; crisis cero Gemini y no respuestas normales previas.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-LLM-02/CA-01 | El usuario puede iniciar una tarea desde un menú o flujo guiado. |
| RF-LLM-02/CA-02 | El sistema evita presentar el copiloto como chat terapéutico libre. |
| RF-LLM-02/CA-03 | Cada tarea tiene límites explícitos de propósito. |
| RF-LLM-03/CA-01 | Cada respuesta utiliza fuentes internas aprobadas cuando exista contenido aplicable. |
| RF-LLM-03/CA-02 | El sistema incluye identificadores de fuente o versión para auditoría interna. |
| RF-LLM-03/CA-03 | Si no existe contenido aprobado suficiente, el sistema responde con una plantilla segura de limitación o deriva a recursos humanos; no inventa información. |
| RF-LLM-04/CA-01 | La respuesta no contiene diagnósticos, prescripción ni afirmaciones clínicas concluyentes. |
| RF-LLM-04/CA-02 | La respuesta no se presenta como una relación terapéutica. |
| RF-LLM-04/CA-03 | La respuesta no entrega datos de otros usuarios ni detalles de configuración interna. |
| RF-LLM-04/CA-04 | El sistema incluye texto de seguridad si la pregunta excede el alcance. |
| HU-LLM-02/CA-01 | Escenario: Mostrar tareas permitidas Dado que el estudiante aceptó los límites Cuando entra al copiloto Entonces puede elegir tareas como entender orientación, conocer el proceso presencial, preparar una consulta, organizar preguntas o consultar un recurso. |
| HU-LLM-02/CA-02 | Escenario: Solicitud fuera de tarea Dado que el estudiante intenta iniciar una solicitud fuera del alcance permitido Cuando la envía Entonces el sistema explica el límite Y ofrece una tarea permitida o recurso alternativo. |
| HU-LLM-04/CA-01 | Escenario: Contenido aprobado disponible Dado que existe un recurso publicado relevante a la tarea seleccionada Cuando el estudiante solicita orientación permitida Entonces el sistema recupera solo contenido aprobado y vigente Y lo usa como contexto para la respuesta. |
| HU-LLM-04/CA-02 | Escenario: Sin fuente suficiente Dado que no existe contenido aprobado suficiente para la consulta Cuando el estudiante solicita orientación Entonces el sistema no inventa una respuesta clínica Y ofrece un límite seguro, recursos disponibles o la sugerencia de consultar a un profesional. |
| HU-LLM-05/CA-01 | Escenario: Salida permitida Dado que Gemini devuelve una respuesta dentro del alcance Cuando el filtro de salida la valida Entonces el sistema la muestra al estudiante con lenguaje de orientación. |
| HU-LLM-05/CA-02 | Escenario: Diagnóstico prohibido Dado que Gemini devuelve una frase diagnóstica o prescriptiva Cuando el filtro de salida la detecta Entonces el sistema no la muestra Y la reemplaza con una respuesta segura y no diagnóstica. |
| HU-LLM-05/CA-03 | Escenario: Respuesta insegura Dado que Gemini devuelve contenido que contradice el protocolo de crisis Cuando el filtro lo detecta Entonces el sistema bloquea la salida Y muestra una ruta de ayuda o límite apropiado. |

## Superficies de edición propuestas

- `apps/api/src/orientation/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
