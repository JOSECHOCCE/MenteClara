# CM-IDN-002 — Implementar registro con hash de contraseña

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-IDN-001](CM-IDN-001.md), [CM-SEC-003](CM-SEC-003.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-AUTH-01](../../02-requisitos-funcionales-campusmente.md), [RF-AUTH-02](../../02-requisitos-funcionales-campusmente.md), [RNF-SEC-02](../../03-requisitos-no-funcionales-campusmente.md), [RNF-PRI-01](../../03-requisitos-no-funcionales-campusmente.md), [HU-AUTH-01](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Validar política y hashear con función robusta/salt; prototipo admite formato válido sin inventar dominio institucional; documentar verificación de correo por entorno.

## Verificación de aceptación

Contraseña jamás persistida plana; correo inválido rechazado; rol STUDENT y conflicto de duplicado documentado.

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
| RNF-SEC-02/CA-01 | La base de datos no contiene contraseñas originales. |
| RNF-SEC-02/CA-02 | El flujo de recuperación usa tokens temporales de un solo uso. |
| RNF-SEC-02/CA-03 | Los logs no contienen contraseñas ni tokens de restablecimiento. |
| RNF-PRI-01/CA-01 | El registro no solicita datos no necesarios para el prototipo. |
| RNF-PRI-01/CA-02 | El QR comparte únicamente campos seleccionados explícitamente. |
| RNF-PRI-01/CA-03 | No se recopilan ubicación, contactos, micrófono, cámara, llamadas, SMS ni actividad externa del dispositivo. |
| HU-AUTH-01/CA-01 | Escenario: Registro exitoso Dado que una persona no tiene una cuenta activa con el correo ingresado Cuando completa nombre, correo válido y contraseña que cumple la política Entonces el sistema crea una cuenta con rol Estudiante Y no almacena la contraseña en texto plano. |
| HU-AUTH-01/CA-02 | Escenario: Correo duplicado Dado que existe una cuenta con el correo ingresado Cuando la persona intenta registrarse Entonces el sistema no crea una cuenta duplicada Y muestra una alternativa para iniciar sesión o recuperar contraseña. |
| HU-AUTH-01/CA-03 | Escenario: Correo inválido Dado que la persona escribe un correo con formato inválido Cuando intenta enviar el formulario Entonces el sistema señala el campo incorrecto Y no procesa el registro. |

## Superficies de edición propuestas

- `apps/api/src/identity/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
