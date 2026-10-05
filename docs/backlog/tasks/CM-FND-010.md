# CM-FND-010 — Crear pipeline CI completo

Bloque: F0. Estado: **VERIFICADO**. Evidencia: [fnd-010-ci-pipeline.md](../../evidencias/fnd-010-ci-pipeline.md).

## Preparación

Dependencias: [CM-FND-007](CM-FND-007.md), [CM-FND-008](CM-FND-008.md), [CM-FND-009](CM-FND-009.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-SEC-11](../../03-requisitos-no-funcionales-campusmente.md), [RNF-MOD-07](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Ejecutar instalación fija, lint, tipos, unitarias, API, E2E elegidas, build, auditoría de dependencias y escaneo de secretos; preparar DB y artefactos.

## Verificación de aceptación

Workflow incluye Playwright/servidores y secret scan explícitos; ejecución real verde o bloqueo reportado con evidencia.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-SEC-11/CA-01 | Se ejecuta un análisis de dependencias en CI o antes del despliegue. |
| RNF-SEC-11/CA-02 | Se documentan vulnerabilidades aceptadas, mitigadas o pendientes. |
| RNF-MOD-07/CA-01 | El proyecto debería aplicar convenciones de formato, análisis estático, revisiones asistidas por IA y revisión humana antes de fusionar cambios críticos. |

## Superficies de edición propuestas

- `.github/workflows/**`
- `scripts/**`
- `package.json`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
