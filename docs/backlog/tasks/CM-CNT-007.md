# CM-CNT-007 — Construir biblioteca y fuentes visibles

Bloque: F2. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-CNT-006](CM-CNT-006.md), [CM-FND-011](CM-FND-011.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-CONT-01](../../02-requisitos-funcionales-campusmente.md), [RF-CONT-02](../../02-requisitos-funcionales-campusmente.md), [RNF-EXP-04](../../03-requisitos-no-funcionales-campusmente.md), [HU-SIM-01](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Lista/buscador/detalle con temas mínimos, fuente, revisión y límites; móvil; recursos funcionan sin Gemini.

## Verificación de aceptación

Recorrido por categoría/búsqueda/recurso en navegador; caída LLM no afecta lectura; metadatos visibles.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-CONT-01/CA-01 | Solo se muestra contenido publicado. |
| RF-CONT-01/CA-02 | Cada recurso presenta fecha de revisión o versión cuando corresponda. |
| RF-CONT-01/CA-03 | Los recursos críticos permanecen accesibles aun si Gemini no está disponible. |
| RF-CONT-02/CA-01 | El buscador no expone borradores ni contenido archivado. |
| RF-CONT-02/CA-02 | La navegación funciona desde dispositivos móviles. |
| RNF-EXP-04/CA-01 | Los recursos y, cuando sea razonable, las respuestas LLM basadas en RAG deberían indicar el recurso o categoría de contenido que las sustentó, sin sobrecargar la experiencia de usuario. |
| HU-SIM-01/CA-01 | Escenario: Visualizar recursos Dado que existen recursos publicados Cuando el estudiante abre la biblioteca Entonces ve categorías y recursos vigentes Y no ve borradores ni contenido archivado. |
| HU-SIM-01/CA-02 | Escenario: Gemini no disponible Dado que Gemini no está disponible Cuando el estudiante abre la biblioteca Entonces puede consultar recursos publicados sin interrupción. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
