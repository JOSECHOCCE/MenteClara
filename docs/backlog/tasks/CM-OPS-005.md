# CM-OPS-005 — Preparar imágenes y despliegue reproducible

Bloque: F10. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-QAL-006](CM-QAL-006.md), [CM-FND-010](CM-FND-010.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [HU-QA-09](../../05-historias-de-usuario-campusmente.md), [RNF-COMP-04](../../03-requisitos-no-funcionales-campusmente.md), [RNF-COMP-05](../../03-requisitos-no-funcionales-campusmente.md), [RNF-MOD-08](../../03-requisitos-no-funcionales-campusmente.md), [RNF-COMP-06](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Dockerfiles multi-stage web/api y proxy HTTPS cuando remoto; migrations-before-serving; userDB mínimo; variables por ambiente.

## Verificación de aceptación

Clon limpio instala/levanta/build/migrate/seed y smoke; placeholders no pasan como claves válidas.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-MOD-08/CA-01 | El sistema deberá poder ejecutarse en desarrollo, pruebas y demostración mediante variables de entorno y configuración externa, sin cambios de código para secretos o URLs. |
| RNF-COMP-04/CA-01 | El sistema debería poder desplegarse de manera repetible usando contenedores, scripts documentados o plataforma de hosting definida, con configuración por variables de entorno. |
| RNF-COMP-05/CA-01 | Las URLs, claves, base de datos, proveedor LLM, correo y modo de ejecución deberán configurarse externamente por ambiente. |
| RNF-COMP-06/CA-01 | La aplicación debería manejar fechas y expiraciones QR usando una zona horaria definida, preferentemente configurable y claramente documentada para el contexto de la UNSCH. |
| HU-QA-09/CA-01 | Escenario: Configuración externa Dado que existe un archivo de ejemplo de variables de entorno Cuando un desarrollador configura valores válidos Entonces puede ejecutar o desplegar el sistema sin modificar secretos en código. |
| HU-QA-09/CA-02 | Escenario: Sin secretos en repositorio Dado que se revisa el repositorio Cuando se busca por patrones de claves y archivos de entorno Entonces no se encuentran credenciales activas ni datos personales reales. |

## Superficies de edición propuestas

- `docker/**`
- `docker-compose.yml`
- `scripts/**`
- `docs/operacion/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
