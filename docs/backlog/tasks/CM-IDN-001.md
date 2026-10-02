# CM-IDN-001 — Crear modelo y contratos de identidad

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-FND-005](CM-FND-005.md), [CM-SEC-001](CM-SEC-001.md), [CM-FND-012](CM-FND-012.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-AUTH-01](../../02-requisitos-funcionales-campusmente.md), [RF-AUTH-02](../../02-requisitos-funcionales-campusmente.md), [HU-AUTH-01](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Crear users roles user_roles sessions y DTOs auth; normalizar correo y garantizar unicidad DB; registro siempre STUDENT. Registrar y ejecutar seeds de perfiles ficticios y roles ahora que existen tablas.

## Verificación de aceptación

Carrera de registros mismo correo crea una cuenta; payload con rol ADMIN no concede privilegios.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-AUTH-01/CA-01 | No se pueden crear dos cuentas con el mismo correo. |
| RF-AUTH-01/CA-02 | El sistema rechaza correos con formato inválido. |
| RF-AUTH-01/CA-03 | El rol inicial de la cuenta creada es Estudiante. |
| RF-AUTH-01/CA-04 | La contraseña nunca se muestra ni se guarda en texto plano. |
| RF-AUTH-02/CA-01 | El sistema acepta un correo personal con sintaxis válida. |
| RF-AUTH-02/CA-02 | El sistema rechaza un correo vacío o con sintaxis inválida. |
| RF-AUTH-02/CA-03 | Existe una configuración que permita definir dominios autorizados para futura producción. |
| HU-AUTH-01/CA-01 | Escenario: Registro exitoso Dado que una persona no tiene una cuenta activa con el correo ingresado Cuando completa nombre, correo válido y contraseña que cumple la política Entonces el sistema crea una cuenta con rol Estudiante Y no almacena la contraseña en texto plano. |
| HU-AUTH-01/CA-02 | Escenario: Correo duplicado Dado que existe una cuenta con el correo ingresado Cuando la persona intenta registrarse Entonces el sistema no crea una cuenta duplicada Y muestra una alternativa para iniciar sesión o recuperar contraseña. |
| HU-AUTH-01/CA-03 | Escenario: Correo inválido Dado que la persona escribe un correo con formato inválido Cuando intenta enviar el formulario Entonces el sistema señala el campo incorrecto Y no procesa el registro. |

## Superficies de edición propuestas

- `prisma/**`
- `apps/api/src/identity/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
