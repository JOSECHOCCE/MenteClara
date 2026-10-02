# CM-PSY-001 — Preparar acceso y panel profesional

Bloque: F6. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-IDN-005](CM-IDN-005.md), [CM-FND-011](CM-FND-011.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-PSY-01](../../02-requisitos-funcionales-campusmente.md), [RF-PSY-07](../../02-requisitos-funcionales-campusmente.md), [HU-PSY-01](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Dashboard profesional solo rol activo; login compartido sin registrarse profesional por cuenta propia; pantalla bloqueada suspendidos.

## Verificación de aceptación

Student/admin sin rol no acceden API/panel; rol quitado corta sesión ya existente.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-PSY-01/CA-01 | Un estudiante no puede acceder al panel profesional. |
| RF-PSY-01/CA-02 | Un psicólogo suspendido no puede consultar pases. |
| RF-PSY-01/CA-03 | Los accesos se registran en auditoría. |
| RF-PSY-07/CA-01 | Todas las rutas profesionales verifican autorización en el servidor. |
| RF-PSY-07/CA-02 | Los errores no revelan información sensible. |
| HU-PSY-01/CA-01 | Escenario: Acceso profesional válido Dado que el usuario posee un rol Psicólogo activo Cuando inicia sesión Entonces puede acceder al panel profesional. |
| HU-PSY-01/CA-02 | Escenario: Estudiante intenta panel profesional Dado que el usuario posee rol Estudiante Cuando intenta abrir una ruta de psicólogo Entonces el backend deniega acceso Y no muestra funcionalidades ni datos profesionales. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `apps/api/src/professional/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
