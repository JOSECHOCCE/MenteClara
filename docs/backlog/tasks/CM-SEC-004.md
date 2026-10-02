# CM-SEC-004 — Crear auditoría append-only y logs redactados

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-FND-005](CM-FND-005.md), [CM-FND-006](CM-FND-006.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-AUD-01](../../03-requisitos-no-funcionales-campusmente.md), [RNF-AUD-02](../../03-requisitos-no-funcionales-campusmente.md), [RNF-OBS-01](../../03-requisitos-no-funcionales-campusmente.md), [RNF-OBS-04](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Crear puerto auditoría y requestId; campos permitidos por evento; registrar cambios críticos sin textos ni tokens; permisos de solo adición para operación normal.

## Verificación de aceptación

Eventos críticos tienen actor/tiempo/resultado; intento de editar auditoría se deniega; canarios secretos no aparecen en logs.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-AUD-01/CA-01 | El sistema deberá auditar eventos como cambios de rol, inicio de sesión administrativo relevante, creación/revocación/consulta de QR, publicación de contenido, cambios de reglas, bloqueos LLM y fallas críticas. |
| RNF-AUD-02/CA-01 | Los registros de auditoría deberían ser de solo adición para perfiles ordinarios. No se deberán editar ni borrar silenciosamente desde la interfaz operativa. |
| RNF-OBS-01/CA-01 | Los servicios deberían emitir logs estructurados con identificador de solicitud, módulo, nivel, evento y error técnico; se excluirán secretos y datos sensibles. |
| RNF-OBS-04/CA-01 | El sistema podría usar identificadores de correlación para diagnosticar una solicitud entre frontend, backend, adaptador LLM y persistencia, sin usar identificadores personales como trazas visibles. |

## Superficies de edición propuestas

- `apps/api/src/audit/**`
- `apps/api/src/common/**`
- `prisma/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
