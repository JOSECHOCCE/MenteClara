# CM-FND-009 — Exponer salud y disponibilidad del backend

Bloque: F0. Estado: **VERIFICADO**. Evidencia: [fnd-009-health-endpoints.md](../../evidencias/fnd-009-health-endpoints.md).

## Preparación

Dependencias: [CM-FND-004](CM-FND-004.md), [CM-FND-006](CM-FND-006.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-OBS-02](../../03-requisitos-no-funcionales-campusmente.md), [RNF-DISP-04](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Crear /health/live y /health/ready; separar liveness de readiness DB/migraciones; no incluir secretos ni datos de usuarios.

## Verificación de aceptación

DB caída mantiene live y falla ready; respuestas solo muestran estado técnico mínimo.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-DISP-04/CA-01 | Cuando una función no esté disponible, el sistema deberá informar con un mensaje comprensible y evitar exponer detalles técnicos, secretos o datos internos. |
| RNF-OBS-02/CA-01 | El sistema debería medir disponibilidad, errores por módulo, latencia de API, latencia LLM, bloqueos de filtros y uso de QR de forma agregada. |

## Superficies de edición propuestas

- `apps/api/src/health/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
