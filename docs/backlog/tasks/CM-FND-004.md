# CM-FND-004 — Levantar PostgreSQL y pgvector en Docker

Bloque: F0. Estado: **VERIFICADO**. Evidencia: [docs/evidencias/fnd-004-docker-postgres.md](../../evidencias/fnd-004-docker-postgres.md).

## Preparación

Dependencias: [CM-FND-002](CM-FND-002.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-COMP-04](../../03-requisitos-no-funcionales-campusmente.md), [RNF-MOD-08](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Definir Compose con healthchecks, volúmenes de demo y extensión vector; no montar carpetas personales ni bases existentes.

## Verificación de aceptación

Arranque limpio, pg_isready y extensión vector disponibles; puertos y host/contenedor documentados.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-MOD-08/CA-01 | El sistema deberá poder ejecutarse en desarrollo, pruebas y demostración mediante variables de entorno y configuración externa, sin cambios de código para secretos o URLs. |
| RNF-COMP-04/CA-01 | El sistema debería poder desplegarse de manera repetible usando contenedores, scripts documentados o plataforma de hosting definida, con configuración por variables de entorno. |

## Superficies de edición propuestas

- `docker-compose.yml`
- `docker/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
