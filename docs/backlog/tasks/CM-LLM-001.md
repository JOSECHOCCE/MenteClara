# CM-LLM-001 — Fijar seis tareas y prompts versionados

Bloque: F7. Estado inicial: **COMPLETADO**. Evidencia: [llm-001-six-tasks-and-orientation-dtos.md](../../evidencias/llm-001-six-tasks-and-orientation-dtos.md).

## Preparación

Dependencias: [CM-IDN-010](CM-IDN-010.md), [CM-CNT-008](CM-CNT-008.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-LLM-01](../../02-requisitos-funcionales-campusmente.md), [RF-LLM-02](../../02-requisitos-funcionales-campusmente.md), [RF-LLM-04](../../02-requisitos-funcionales-campusmente.md), [RNF-LLM-04](../../03-requisitos-no-funcionales-campusmente.md), [HU-LLM-01](../../05-historias-de-usuario-campusmente.md), [HU-LLM-02](../../05-historias-de-usuario-campusmente.md), [HU-LLM-05](../../05-historias-de-usuario-campusmente.md), [RNF-LLM-12](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Catálogo único de seis códigos de 11/14; prompts revisados demo, estados/fuente/version; ningún alias ASK_ABOUT_PROCESS.

## Verificación de aceptación

Menú y DTO comparten códigos; tarea desconocida denegada; texto de prompts no expuesto ni secreto en instrucción.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-LLM-01/CA-01 | El estudiante acepta explícitamente el aviso antes de la primera interacción. |
| RF-LLM-01/CA-02 | El aviso incluye una ruta visible hacia ayuda profesional y crisis. |
| RF-LLM-01/CA-03 | La aceptación queda asociada a la versión vigente del aviso. |
| RF-LLM-02/CA-01 | El usuario puede iniciar una tarea desde un menú o flujo guiado. |
| RF-LLM-02/CA-02 | El sistema evita presentar el copiloto como chat terapéutico libre. |
| RF-LLM-02/CA-03 | Cada tarea tiene límites explícitos de propósito. |
| RF-LLM-04/CA-01 | La respuesta no contiene diagnósticos, prescripción ni afirmaciones clínicas concluyentes. |
| RF-LLM-04/CA-02 | La respuesta no se presenta como una relación terapéutica. |
| RF-LLM-04/CA-03 | La respuesta no entrega datos de otros usuarios ni detalles de configuración interna. |
| RF-LLM-04/CA-04 | El sistema incluye texto de seguridad si la pregunta excede el alcance. |
| RNF-LLM-04/CA-01 | Los prompts no se construyen directamente desde texto no confiable. |
| RNF-LLM-04/CA-02 | Las instrucciones prohíben diagnóstico, prescripción, terapia autónoma y respuesta de crisis. |
| RNF-LLM-04/CA-03 | Cada versión de prompt se puede identificar en auditoría técnica. |
| RNF-LLM-12/CA-01 | Cada contenido publicado conserva responsable y fecha de revisión. |
| RNF-LLM-12/CA-02 | Ningún contenido generado automáticamente se publica sin revisión/autorización. |
| HU-LLM-01/CA-01 | Escenario: Aviso inicial Dado que el estudiante usa el copiloto por primera vez o el aviso cambió Cuando abre el módulo Entonces ve límites, rutas de ayuda y alcance permitido Y debe aceptarlos explícitamente antes de continuar. |
| HU-LLM-02/CA-01 | Escenario: Mostrar tareas permitidas Dado que el estudiante aceptó los límites Cuando entra al copiloto Entonces puede elegir tareas como entender orientación, conocer el proceso presencial, preparar una consulta, organizar preguntas o consultar un recurso. |
| HU-LLM-02/CA-02 | Escenario: Solicitud fuera de tarea Dado que el estudiante intenta iniciar una solicitud fuera del alcance permitido Cuando la envía Entonces el sistema explica el límite Y ofrece una tarea permitida o recurso alternativo. |
| HU-LLM-05/CA-01 | Escenario: Salida permitida Dado que Gemini devuelve una respuesta dentro del alcance Cuando el filtro de salida la valida Entonces el sistema la muestra al estudiante con lenguaje de orientación. |
| HU-LLM-05/CA-02 | Escenario: Diagnóstico prohibido Dado que Gemini devuelve una frase diagnóstica o prescriptiva Cuando el filtro de salida la detecta Entonces el sistema no la muestra Y la reemplaza con una respuesta segura y no diagnóstica. |
| HU-LLM-05/CA-03 | Escenario: Respuesta insegura Dado que Gemini devuelve contenido que contradice el protocolo de crisis Cuando el filtro lo detecta Entonces el sistema bloquea la salida Y muestra una ruta de ayuda o límite apropiado. |

## Superficies de edición propuestas

- `apps/api/src/orientation/**`
- `prisma/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
