# CM-ADM-008 — Gestionar configuración no clínica con esquema

Bloque: F8. Estado: **COMPLETADO**. Evidencia: [adm-008-operational-parameters-and-qr-ttl.md](../../evidencias/adm-008-operational-parameters-and-qr-ttl.md).

## Preparación

Dependencias: [CM-IDN-005](CM-IDN-005.md), [CM-SEC-004](CM-SEC-004.md).

Gates: DEC-P01. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-ADMIN-02](../../02-requisitos-funcionales-campusmente.md), [RF-ADMIN-06](../../02-requisitos-funcionales-campusmente.md), [RNF-MOD-08](../../03-requisitos-no-funcionales-campusmente.md), [HU-ADMIN-02](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

GET/PUT settings con whitelist/tipo/version; prohibir claves y umbrales clínicos; política QR versionada fija 7 d Fase 1 y conflicto configuración registrado DEC-P01.

## Verificación de aceptación

PUT sin CSRF falla; no reactivar viejos pases; TTL distinto10080 no aplica sin decisión de alcance explícita.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-ADMIN-02/CA-01 | El administrador no modifica umbrales clínicos ni contactos de crisis salvo que tenga rol clínico autorizado. |
| RF-ADMIN-02/CA-02 | Los cambios de configuración se registran. |
| RF-ADMIN-06/CA-01 | La política se aplica a nuevos pases. |
| RF-ADMIN-06/CA-02 | Los cambios no reactivan pases revocados o expirados. |
| RNF-MOD-08/CA-01 | El sistema deberá poder ejecutarse en desarrollo, pruebas y demostración mediante variables de entorno y configuración externa, sin cambios de código para secretos o URLs. |
| HU-ADMIN-02/CA-01 | Escenario: Cambiar vigencia de QR Dado que el administrador tiene permiso operativo Cuando actualiza la duración predeterminada de nuevos QR Entonces el sistema aplica el valor a pases futuros Y registra el cambio. |
| HU-ADMIN-02/CA-02 | Escenario: Restricción clínica Dado que el administrador no posee rol clínico Cuando intenta cambiar una regla de crisis o umbral clínico Entonces el sistema deniega la operación. |

## Superficies de edición propuestas

- `apps/api/src/administration/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
