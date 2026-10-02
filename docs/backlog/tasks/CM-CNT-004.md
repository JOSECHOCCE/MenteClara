# CM-CNT-004 — Publicar, reemplazar y archivar versiones

Bloque: F2. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-CNT-003](CM-CNT-003.md), [CM-SEC-005](CM-SEC-005.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-CONT-05](../../02-requisitos-funcionales-campusmente.md), [RF-CONT-06](../../02-requisitos-funcionales-campusmente.md), [HU-CONT-03](../../05-historias-de-usuario-campusmente.md), [HU-CONT-04](../../05-historias-de-usuario-campusmente.md), [RNF-AUD-04](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Publicar versión aprobada/vigente; actualizar current_version en transacción; archivar excluye inmediatamente biblioteca/retrieval aunque job atrase.

## Verificación de aceptación

No publicar DRAFT/APPROVED vencido; archivo y reemplazo hacen inaccesible versión vieja al consumo público autenticado.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-CONT-05/CA-01 | No se puede publicar contenido no aprobado. |
| RF-CONT-05/CA-02 | El contenido archivado deja de aparecer a estudiantes y RAG. |
| RF-CONT-05/CA-03 | Se conserva trazabilidad histórica de versiones. |
| RF-CONT-06/CA-01 | El contenido publicado tiene fuente y responsable. |
| RF-CONT-06/CA-02 | Se puede identificar qué versión estuvo vigente en una fecha determinada. |
| RNF-AUD-04/CA-01 | Cada resultado orientativo deberá poder vincularse internamente con la versión de instrumento, regla y contenido utilizada. Cada recurso publicado deberá vincularse con fuente y revisor. |
| HU-CONT-03/CA-01 | Escenario: Publicar recurso aprobado Dado que un recurso fue aprobado Cuando el revisor lo publica Entonces el estudiante puede verlo Y el mecanismo RAG puede considerarlo como fuente vigente. |
| HU-CONT-03/CA-02 | Escenario: Archivar recurso Dado que un recurso publicado está desactualizado Cuando el revisor lo archiva Entonces deja de aparecer a estudiantes Y deja de recuperarse para Gemini. |
| HU-CONT-04/CA-01 | Escenario: Consultar trazabilidad Dado que el revisor abre un recurso Cuando visualiza sus detalles Entonces ve versión, fuente, responsable, estado y fechas de creación/revisión/publicación según corresponda. |

## Superficies de edición propuestas

- `apps/api/src/content/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
