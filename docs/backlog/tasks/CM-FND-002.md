# CM-FND-002 — Crear monorepo y fijar dependencias compatibles

Bloque: F0. Estado: **VERIFICADO**. Evidencia: [docs/evidencias/fnd-002-monorepo.md](../../evidencias/fnd-002-monorepo.md).

## Preparación

Dependencias: [CM-FND-001](CM-FND-001.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-MOD-07](../../03-requisitos-no-funcionales-campusmente.md), [RNF-COMP-05](../../03-requisitos-no-funcionales-campusmente.md), [RNF-MOD-01](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Crear workspaces apps/web apps/api packages/ui packages/contracts packages/config; elegir versiones compatibles comprobando documentación oficial y guardar lockfile y engines.

## Verificación de aceptación

Instalación con lockfile desde clon limpio; scripts inexistentes deben fallar claramente, sin resultados ficticios.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-MOD-01/CA-01 | El sistema deberá organizarse en módulos con responsabilidad clara: identidad, evaluación, reglas, crisis, orientación LLM, simulador, QR, panel profesional, contenido y administración. |
| RNF-MOD-07/CA-01 | El proyecto debería aplicar convenciones de formato, análisis estático, revisiones asistidas por IA y revisión humana antes de fusionar cambios críticos. |
| RNF-COMP-05/CA-01 | Las URLs, claves, base de datos, proveedor LLM, correo y modo de ejecución deberán configurarse externamente por ambiente. |

## Superficies de edición propuestas

- `package.json`
- `pnpm-workspace.yaml`
- `pnpm-lock.yaml`
- `apps/**`
- `packages/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
