# CM-QAL-006 — Comprobar arquitectura y contratos completos

Bloque: F9. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-LLM-009](CM-LLM-009.md), [CM-ADM-010](CM-ADM-010.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-MOD-01](../../03-requisitos-no-funcionales-campusmente.md), [RNF-MOD-02](../../03-requisitos-no-funcionales-campusmente.md), [RNF-MOD-06](../../03-requisitos-no-funcionales-campusmente.md), [RNF-MOD-07](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

OpenAPI paths/DTO/status/error/roles y cliente compartido; reglas de imports y frontera HTTP; C4/ADRs vs código actual.

## Verificación de aceptación

No endpoints documentados ausentes sin pendiente; no imports invertidos; lista diff contrato-real resuelta.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-MOD-01/CA-01 | El sistema deberá organizarse en módulos con responsabilidad clara: identidad, evaluación, reglas, crisis, orientación LLM, simulador, QR, panel profesional, contenido y administración. |
| RNF-MOD-02/CA-01 | Los módulos críticos deberán comunicarse mediante interfaces o contratos explícitos. El módulo LLM no deberá modificar directamente evaluaciones, decisiones de crisis ni datos QR. |
| RNF-MOD-06/CA-01 | Las APIs deberían estar documentadas con contratos de solicitud/respuesta, autenticación, códigos de error y permisos requeridos. |
| RNF-MOD-07/CA-01 | El proyecto debería aplicar convenciones de formato, análisis estático, revisiones asistidas por IA y revisión humana antes de fusionar cambios críticos. |

## Superficies de edición propuestas

- `packages/contracts/**`
- `tests/**`
- `docs/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
