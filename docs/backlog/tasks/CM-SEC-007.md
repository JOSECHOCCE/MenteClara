# CM-SEC-007 — Sanitizar renderizado y aplicar encabezados web

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-FND-011](CM-FND-011.md), [CM-SEC-003](CM-SEC-003.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-SEC-07](../../03-requisitos-no-funcionales-campusmente.md), [RNF-SEC-12](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Sanitizar Markdown y escape de texto; CSP y protección de framing; no URLs con contenido privado ni caches de pantallas sensibles.

## Verificación de aceptación

Payload XSS visible como texto; framing denegado; regresión CSP permite recursos requeridos y bloquea scripts no permitidos.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-SEC-07/CA-01 | Formularios rechazan valores fuera de los rangos permitidos. |
| RNF-SEC-07/CA-02 | El texto del usuario no puede ejecutar scripts al visualizarse. |
| RNF-SEC-07/CA-03 | Las consultas a base de datos usan mecanismos parametrizados u ORM seguro. |
| RNF-SEC-07/CA-04 | Las cargas de archivos, si se incorporan en el futuro, se bloquearán hasta definir un control específico. |
| RNF-SEC-12/CA-01 | La aplicación incluye una política de seguridad de contenido razonable para el entorno. |
| RNF-SEC-12/CA-02 | La interfaz no puede embeberse en iframes no autorizados. |

## Superficies de edición propuestas

- `apps/web/**`
- `packages/ui/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
