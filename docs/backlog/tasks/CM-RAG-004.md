# CM-RAG-004 — Implementar retrieval y calibración

Bloque: F7. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-RAG-003](CM-RAG-003.md), [CM-SEC-001](CM-SEC-001.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-LLM-03](../../02-requisitos-funcionales-campusmente.md), [RNF-LLM-05](../../03-requisitos-no-funcionales-campusmente.md), [RNF-EXP-04](../../03-requisitos-no-funcionales-campusmente.md), [HU-LLM-04](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Puerto retrieval pgvector, topK/dimensiones/umbral configurados; validar permisos/estado/version al servir; corpus positivo/negativo para umbral.

## Verificación de aceptación

Pruebas calibradas documentan relevancia; fuente retirada no llega aunque índice atrasado; insuficiencia fallback.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-LLM-03/CA-01 | Cada respuesta utiliza fuentes internas aprobadas cuando exista contenido aplicable. |
| RF-LLM-03/CA-02 | El sistema incluye identificadores de fuente o versión para auditoría interna. |
| RF-LLM-03/CA-03 | Si no existe contenido aprobado suficiente, el sistema responde con una plantilla segura de limitación o deriva a recursos humanos; no inventa información. |
| RNF-LLM-05/CA-01 | Borradores y recursos archivados no se indexan o no se recuperan. |
| RNF-LLM-05/CA-02 | Cada fragmento recuperado está asociado a versión y fuente interna. |
| RNF-LLM-05/CA-03 | Si no existe contenido suficiente, el sistema no inventa una respuesta y deriva a recursos o información de límite. |
| RNF-EXP-04/CA-01 | Los recursos y, cuando sea razonable, las respuestas LLM basadas en RAG deberían indicar el recurso o categoría de contenido que las sustentó, sin sobrecargar la experiencia de usuario. |
| HU-LLM-04/CA-01 | Escenario: Contenido aprobado disponible Dado que existe un recurso publicado relevante a la tarea seleccionada Cuando el estudiante solicita orientación permitida Entonces el sistema recupera solo contenido aprobado y vigente Y lo usa como contexto para la respuesta. |
| HU-LLM-04/CA-02 | Escenario: Sin fuente suficiente Dado que no existe contenido aprobado suficiente para la consulta Cuando el estudiante solicita orientación Entonces el sistema no inventa una respuesta clínica Y ofrece un límite seguro, recursos disponibles o la sugerencia de consultar a un profesional. |

## Superficies de edición propuestas

- `apps/api/src/orientation/**`
- `tests/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
