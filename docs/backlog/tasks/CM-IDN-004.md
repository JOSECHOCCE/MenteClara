# CM-IDN-004 — Construir pantallas de acceso y dashboard por rol

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-IDN-003](CM-IDN-003.md), [CM-FND-011](CM-FND-011.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-AUTH-03](../../02-requisitos-funcionales-campusmente.md), [RNF-USE-08](../../03-requisitos-no-funcionales-campusmente.md), [RNF-USE-09](../../03-requisitos-no-funcionales-campusmente.md), [HU-AUTH-02](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Registro/login con mensajes seguros, rutas protegidas y dashboard por rol; preservar ayuda contextual y errores; perfil mínimo sin clínicas.

## Verificación de aceptación

Recorrido navegador registro/login/logout y acceso directo a ruta protegida; foco y errores vinculados.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-AUTH-03/CA-01 | Un usuario activo puede ingresar con correo y contraseña válidos. |
| RF-AUTH-03/CA-02 | Credenciales inválidas muestran un mensaje genérico. |
| RF-AUTH-03/CA-03 | El usuario puede cerrar sesión desde cualquier pantalla autenticada. |
| RF-AUTH-03/CA-04 | Al cerrar sesión, no se puede acceder a páginas protegidas usando la sesión anterior. |
| RNF-USE-08/CA-01 | La interfaz debería ofrecer textos breves de ayuda sobre consentimiento, evaluación, QR, simulador y límites del copiloto sin obligar al usuario a abandonar su tarea. |
| RNF-USE-09/CA-01 | Las pantallas deberán presentar una tarea principal por vista, agrupar información, evitar textos excesivamente densos y permitir retomar acciones pendientes. |
| HU-AUTH-02/CA-01 | Escenario: Inicio de sesión válido Dado que el usuario tiene una cuenta activa Cuando ingresa correo y contraseña correctos Entonces accede al panel correspondiente a su rol. |
| HU-AUTH-02/CA-02 | Escenario: Credenciales inválidas Dado que el correo o contraseña no son válidos Cuando intenta iniciar sesión Entonces el sistema rechaza el acceso Y muestra un mensaje genérico que no revela cuál dato falló. |
| HU-AUTH-02/CA-03 | Escenario: Cierre de sesión Dado que el usuario tiene una sesión activa Cuando selecciona cerrar sesión Entonces el sistema invalida la sesión Y las rutas protegidas requieren autenticación nuevamente. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `packages/ui/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
