# CM-IDN-005 — Implementar gestión de roles y estados con autorización

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-IDN-003](CM-IDN-003.md), [CM-SEC-004](CM-SEC-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-AUTH-05](../../02-requisitos-funcionales-campusmente.md), [RF-ADMIN-01](../../02-requisitos-funcionales-campusmente.md), [HU-ADMIN-01](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Asignar/revocar rol administrativo desde cuenta autorizada; registrar autorización clínica demo/futura; suspender/desactivar invalida sesiones.

## Verificación de aceptación

Student no se eleva; rol retirado bloquea sesión existente; admin no accede a datos privados al gestionar usuarios.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-AUTH-05/CA-01 | Un estudiante no puede elevar su propio rol. |
| RF-AUTH-05/CA-02 | Solo usuarios con permiso administrativo pueden cambiar roles. |
| RF-AUTH-05/CA-03 | Todo cambio de rol se registra en auditoría. |
| RF-ADMIN-01/CA-01 | No puede visualizar respuestas individuales de evaluación como parte de la gestión general. |
| RF-ADMIN-01/CA-02 | Todo cambio de estado o rol queda auditado. |
| HU-ADMIN-01/CA-01 | Escenario: Asignar rol profesional Dado que el administrador está autorizado Cuando asigna rol Psicólogo a una cuenta activa Entonces el backend actualiza permisos Y registra actor, fecha, rol anterior y rol nuevo. |
| HU-ADMIN-01/CA-02 | Escenario: Protección de datos clínicos Dado que el administrador consulta una cuenta de estudiante Cuando revisa información administrativa Entonces no puede abrir cuestionarios, ficha privada, resultados individuales ni conversación personal. |

## Superficies de edición propuestas

- `apps/api/src/identity/**`
- `apps/api/src/administration/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
