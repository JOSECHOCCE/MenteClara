# CM-FND-007 — Configurar pruebas unitarias y API con DB temporal

Bloque: F0. Estado: **VERIFICADO**. Evidencia: [fnd-007-testing-database.md](../../evidencias/fnd-007-testing-database.md).

## Preparación

Dependencias: [CM-FND-003](CM-FND-003.md), [CM-FND-005](CM-FND-005.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-REL-08](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Instalar Jest/Supertest y aislamiento por ejecución; crear factories sintéticas y limpieza de datos limitada al entorno de prueba.

## Verificación de aceptación

Una prueba unitaria significativa y una API con persistencia real pasan; proteger contra DATABASE_URL no de prueba.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-REL-08/CA-01 | El proyecto deberá incluir pruebas automatizadas para los componentes críticos: autenticación, RBAC, cálculo de cuestionarios, crisis, QR, filtros LLM y autorización de API. |

## Superficies de edición propuestas

- `tests/**`
- `apps/api/**`
- `package.json`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
