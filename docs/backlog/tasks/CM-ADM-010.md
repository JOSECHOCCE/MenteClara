# CM-ADM-010 — Gestionar incidentes y alertas técnicas

Bloque: F8. Estado inicial: **COMPLETADO**. Evidencia: [adm-010-incident-management-and-technical-alerts.md](../../evidencias/adm-010-incident-management-and-technical-alerts.md).

## Preparación

Dependencias: [CM-ADM-007](CM-ADM-007.md), [CM-SEC-004](CM-SEC-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-ADMIN-07](../../02-requisitos-funcionales-campusmente.md), [RNF-OBS-03](../../03-requisitos-no-funcionales-campusmente.md), [HU-ADMIN-05](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

CRUD incidentes estados/owner y alertas por límites operativos; no narrativas clínicas; deduplicación y cierre auditable.

## Verificación de aceptación

Ciclo abierto/enrevisión/mitigado/cerrado; alerta no muestra salud; asignado y tiempos conservados.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-ADMIN-07/CA-01 | Un incidente puede tener estado abierto, en revisión, mitigado o cerrado. |
| RF-ADMIN-07/CA-02 | Se conserva trazabilidad de responsable y fecha. |
| RNF-OBS-03/CA-01 | El sistema podría generar alertas para fallas repetidas de autenticación, errores continuos de Gemini, picos de respuestas bloqueadas o errores de consulta QR. |
| HU-ADMIN-05/CA-01 | Escenario: Crear incidente Dado que el administrador identifica un evento técnico relevante Cuando crea un incidente Entonces puede asignar categoría, estado y responsable. |
| HU-ADMIN-05/CA-02 | Escenario: Cerrar incidente Dado que un incidente fue mitigado Cuando el administrador lo cierra Entonces el sistema registra fecha, responsable y resolución resumida. |

## Superficies de edición propuestas

- `apps/api/src/administration/**`
- `apps/web/app/**`
- `prisma/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
