# CM-FND-005 — Preparar Prisma y migraciones reproducibles

Bloque: F0. Estado: **VERIFICADO**. Evidencia: [docs/evidencias/fnd-005-prisma-migrations.md](../../evidencias/fnd-005-prisma-migrations.md).

## Preparación

Dependencias: [CM-FND-004](CM-FND-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-MOD-09](../../03-requisitos-no-funcionales-campusmente.md), [RNF-PRI-03](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Configurar cliente y primera migración con UUID y timestamps UTC; establecer convenciones FK, índices y separación de dominios.

## Verificación de aceptación

migrate deploy y generación de cliente funcionan en DB temporal; repetir deploy no duplica objetos.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-PRI-03/CA-01 | Las respuestas no duplican correo o nombre del estudiante. |
| RNF-PRI-03/CA-02 | El acceso a datos de identidad y evaluación está segmentado por permiso. |
| RNF-PRI-03/CA-03 | La documentación explica los límites de seudonimización. |
| RNF-MOD-09/CA-01 | Los cambios persistentes de esquema deberían ejecutarse mediante migraciones versionadas, reproducibles y probadas con datos ficticios. |

## Superficies de edición propuestas

- `prisma/**`
- `apps/api/src/infrastructure/**`
- `package.json`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
