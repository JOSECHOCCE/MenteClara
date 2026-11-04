# CM-ADM-009 — Construir cuentas, roles y configuración

Bloque: F8. Estado: **COMPLETADO**. Evidencia: [adm-009-user-roles-and-immediate-session-revocation.md](../../evidencias/adm-009-user-roles-and-immediate-session-revocation.md).

## Preparación

Dependencias: [CM-ADM-008](CM-ADM-008.md), [CM-IDN-005](CM-IDN-005.md).

Gates: DEC-P01. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-ADMIN-01](../../02-requisitos-funcionales-campusmente.md), [RF-ADMIN-02](../../02-requisitos-funcionales-campusmente.md), [RF-ADMIN-06](../../02-requisitos-funcionales-campusmente.md), [HU-ADMIN-01](../../05-historias-de-usuario-campusmente.md), [HU-ADMIN-02](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

UI usuarios búsquedas estados roles y settings permitidas; confirmaciones consecuencias; evidencia autorización clínica al asignar.

## Verificación de aceptación

Cambio rol/estado auditado y corta acceso actual; secreto nunca devuelto; TTL vigente claramente siete días.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-ADMIN-01/CA-01 | No puede visualizar respuestas individuales de evaluación como parte de la gestión general. |
| RF-ADMIN-01/CA-02 | Todo cambio de estado o rol queda auditado. |
| RF-ADMIN-02/CA-01 | El administrador no modifica umbrales clínicos ni contactos de crisis salvo que tenga rol clínico autorizado. |
| RF-ADMIN-02/CA-02 | Los cambios de configuración se registran. |
| RF-ADMIN-06/CA-01 | La política se aplica a nuevos pases. |
| RF-ADMIN-06/CA-02 | Los cambios no reactivan pases revocados o expirados. |
| HU-ADMIN-01/CA-01 | Escenario: Asignar rol profesional Dado que el administrador está autorizado Cuando asigna rol Psicólogo a una cuenta activa Entonces el backend actualiza permisos Y registra actor, fecha, rol anterior y rol nuevo. |
| HU-ADMIN-01/CA-02 | Escenario: Protección de datos clínicos Dado que el administrador consulta una cuenta de estudiante Cuando revisa información administrativa Entonces no puede abrir cuestionarios, ficha privada, resultados individuales ni conversación personal. |
| HU-ADMIN-02/CA-01 | Escenario: Cambiar vigencia de QR Dado que el administrador tiene permiso operativo Cuando actualiza la duración predeterminada de nuevos QR Entonces el sistema aplica el valor a pases futuros Y registra el cambio. |
| HU-ADMIN-02/CA-02 | Escenario: Restricción clínica Dado que el administrador no posee rol clínico Cuando intenta cambiar una regla de crisis o umbral clínico Entonces el sistema deniega la operación. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
